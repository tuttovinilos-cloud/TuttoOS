-- ---------- Lo único que la página puede llamar ----------
create function public.guardar(op uuid, cambios jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p tutto.personas := tutto.yo(); c record; a jsonb; b jsonb; r bigint; res jsonb := '[]'; mapa jsonb := '{}'; nid text; ya jsonb; ab text[] := '{}'; tr text[] := '{}';
begin
  if jsonb_typeof(cambios) <> 'array' or jsonb_array_length(cambios) > 3000 or pg_column_size(cambios) > 6000000 then perform tutto.no('Son demasiados cambios a la vez.'); end if;
  perform pg_advisory_xact_lock(7001);
  select resultado into ya from tutto.operaciones o where o.op = guardar.op and o.quien = p.id;
  if ya is not null then return ya; end if;
  for c in select x->>'t' t, x->>'i' i, (x->>'r')::bigint r, x->'d' d from jsonb_array_elements(cambios) with ordinality z(x,n)
           order by array_position(array['clientes','abonos','pedidos','proyectos','fusiones'], x->>'t'), n loop
    if c.t is null or c.t not in ('clientes','pedidos','proyectos','abonos','fusiones') or jsonb_typeof(c.d) <> 'object' or c.d->>'id' is distinct from c.i then perform tutto.no('Cambio no válido.'); end if;
    b := c.d; nid := c.i; a := null;
    if c.t in ('pedidos','proyectos','abonos') and mapa ? (b->>'clienteId') then b := b || jsonb_build_object('clienteId', mapa->(b->>'clienteId')); end if;
    if c.r is null then
      if exists (select 1 from tutto.fichas f where f.tipo = c.t and f.id = c.i) then
        -- Dos personas crearon a la vez: el segundo toma el número siguiente.
        if c.t = 'proyectos' then
          select max((f.doc->>'numero')::bigint) + 1 into r from tutto.fichas f where f.tipo = c.t;
          b := b || jsonb_build_object('numero', r, 'id', 900000 + r); nid := (900000 + r)::text;
        elsif c.t in ('clientes','pedidos') then
          select max(f.id::bigint) + 1 into r from tutto.fichas f where f.tipo = c.t; b := b || jsonb_build_object('id', r); nid := r::text;
          if c.t = 'clientes' then mapa := mapa || jsonb_build_object(c.i, r); end if;
        else perform tutto.no('Ese registro ya existe.'); end if;
      elsif c.t in ('clientes','pedidos','proyectos') and c.i !~ '^\d{1,9}$' then perform tutto.no('Número no válido.'); end if;
    else
      select f.doc into a from tutto.fichas f where f.tipo = c.t and f.id = c.i and f.rev = c.r;
      if a is null then raise exception 'Otra persona cambió esto al mismo tiempo. Ya tienes lo más reciente: revisa y repite tu cambio.' using errcode = 'P0002'; end if;
    end if;
    b := case c.t when 'clientes' then tutto.cliente(p, a, b) when 'abonos' then tutto.abono(p, a, b) when 'fusiones' then b else tutto.cobrable(p, c.t, a, b) end;
    if c.t = 'fusiones' then
      if not tutto.puede(p,'fusionar') then perform tutto.no('Solo el administrador fusiona.'); end if;
      b := case when a is null then b || jsonb_build_object('quien', p.id, 'hora', tutto.ahora()) else a || jsonb_build_object('deshecha', true) end;
    end if;
    r := nextval('tutto.rev');
    insert into tutto.fichas values (c.t, nid, b, r) on conflict (tipo, id) do update set doc = excluded.doc, rev = excluded.rev;
    insert into tutto.auditoria (quien, tipo, ficha, antes, despues) values (p.id, c.t, nid, a, b);
    if c.t = 'abonos' then ab := ab || nid; elsif c.t in ('pedidos','proyectos') then
      select ab || coalesce(array_agg(x->>'grupo'),'{}'), tr || coalesce(array_agg(x->>'grupo') filter (where x->>'metodo' = 'Traslado'),'{}') into ab, tr from jsonb_array_elements(b->'pagos') x; end if;
    res := res || jsonb_build_array(jsonb_build_object('t', c.t, 'i', nid, 'r', r, 'd', case when c.t = 'clientes' and not tutto.puede(p,'clientes') then tutto.basico(b) else b end) || case when nid <> c.i then jsonb_build_object('de', c.i) else '{}' end);
  end loop;
  perform tutto.cuadrar(ab, tr);
  insert into tutto.operaciones values (guardar.op, p.id, now(), res);
  delete from tutto.operaciones where hora < now() - interval '3 days';
  return res;
end $$;

create function public.leer(desde bigint default 0, generacion int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare p tutto.personas := tutto.yo(); e tutto.estado; cli boolean := tutto.puede(p,'clientes'); adm boolean := p.rol = 'admin'; begin
  select * into e from tutto.estado; if generacion <> e.gen then desde := 0; end if;
  return jsonb_build_object('yo', p.id, 'usuario', p.usuario, 'gen', e.gen, 'etapa', e.etapa, 'importado', e.importado, 'todo', desde = 0,
    'rev', (select coalesce(max(rev),0) from tutto.fichas),
    'gente', (select jsonb_agg(jsonb_build_object('id', g.id, 'nombre', g.nombre, 'rol', g.rol, 'activo', g.activo, 'extra', g.extra) || case when adm then jsonb_build_object('telefono', g.telefono, 'nota', g.nota, 'tardes', g.tardes, 'acceso', g.uid is not null, 'usuario', g.usuario) else '{"telefono":"","nota":"","tardes":{}}' end order by g.orden) from tutto.personas g),
    'roles', (select jsonb_object_agg(id, cambios) from tutto.roles where cambios <> '{}'),
    'historial', case when adm then (select coalesce(jsonb_agg(h.x),'[]') from (select jsonb_build_object('hora', (extract(epoch from hora)*1000)::bigint, 'quien', quien, 'texto', texto) x from tutto.config_historial order by n desc limit 300) h) else '[]' end,
    'fichas', (select coalesce(jsonb_agg(jsonb_build_object('t', f.tipo, 'i', f.id, 'r', f.rev, 'd', case when f.tipo = 'clientes' and not cli then tutto.basico(f.doc) else f.doc end)),'[]') from tutto.fichas f where f.rev > desde));
end $$;

create function public.guardar_equipo(gente jsonb, cambios_roles jsonb, textos jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare p tutto.personas := tutto.yo(); g jsonb; v tutto.personas; begin
  if p.rol <> 'admin' then perform tutto.no('Solo el administrador entra a Configuración.'); end if;
  perform pg_advisory_xact_lock(7001);
  for g in select * from jsonb_array_elements(gente) loop
    if tutto.clave(g->>'nombre') = '' or g->>'id' !~ '^[a-z0-9]{1,30}$' then perform tutto.no('Escribe el nombre.'); end if;
    if exists (select 1 from jsonb_array_elements(gente) o where o->>'id' <> g->>'id' and tutto.clave(o->>'nombre') = tutto.clave(g->>'nombre')) then perform tutto.no('Hay dos personas con el mismo nombre.'); end if;
    select * into v from tutto.personas where id = g->>'id';
    if v.id is null then
      if g->>'rol' = 'admin' then perform tutto.no('Solo hay un administrador.'); end if;
      insert into tutto.personas (id, nombre, rol) values (g->>'id', left(g->>'nombre',40), g->>'rol');
    elsif (v.rol = 'admin') <> (g->>'rol' = 'admin') or (v.rol = 'admin' and not (g->>'activo')::boolean) then perform tutto.no('El administrador no se puede cambiar ni desactivar.');
    end if;
    update tutto.personas set nombre = left(g->>'nombre',40), rol = g->>'rol', activo = (g->>'activo')::boolean, telefono = left(coalesce(g->>'telefono',''),30), nota = left(coalesce(g->>'nota',''),120), extra = coalesce(g->'extra','{}') - array['config','fusionar'], tardes = coalesce(g->'tardes','{}') where id = g->>'id';
  end loop;
  update tutto.roles r set cambios = coalesce(cambios_roles->r.id,'{}') - array['config','fusionar'] where r.id <> 'admin';
  insert into tutto.config_historial (quien, texto) select p.id, left(x,300) from jsonb_array_elements_text(coalesce(textos,'[]')) with ordinality t(x,i) order by i;
end $$;

-- Código de un solo uso para que alguien cree su clave. Dura 24 horas.
create function public.dar_acceso(persona text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p tutto.personas := tutto.yo(); v tutto.personas; c text; u text; begin
  if p.rol <> 'admin' then perform tutto.no('Solo el administrador da acceso.'); end if;
  select * into v from tutto.personas where id = persona and activo;
  if v.id is null then perform tutto.no('Esa persona no está activa.'); end if;
  c := upper(substr(replace(gen_random_uuid()::text,'-',''),1,5)||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,5));
  u := coalesce(v.usuario, tutto.clave(v.nombre)); if exists (select 1 from tutto.personas where usuario = u and id <> v.id) then u := u || v.orden; end if;
  update tutto.personas set usuario = u, codigo = encode(sha256(convert_to(tutto.clave(c),'UTF8')),'hex'), codigo_vence = now() + interval '24 hours', codigo_fallos = 0 where id = v.id;
  insert into tutto.config_historial (quien, texto) values (p.id, 'Dio un código de acceso a '||v.nombre);
  return jsonb_build_object('codigo', c, 'usuario', u);
end $$;

-- Copia de Comanda. Solo mientras dure la prueba; antes guarda un respaldo de lo que había.
create function public.importar(datos jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p tutto.personas := tutto.yo(); n int; t text; begin
  if p.rol <> 'admin' then perform tutto.no('Solo el administrador puede traer datos.'); end if;
  if (select etapa from tutto.estado) <> 'prueba' then perform tutto.no('TuttoOS ya está en uso: no se puede reemplazar todo.'); end if;
  if coalesce(jsonb_array_length(datos->'clientes'),0) = 0 or coalesce(jsonb_array_length(datos->'pedidos'),0) = 0 then perform tutto.no('No llegaron los datos de Comanda.'); end if;
  perform pg_advisory_xact_lock(7001);
  if exists (select 1 from tutto.fichas) then insert into tutto.respaldos (motivo, fichas) select 'Antes de traer Comanda', jsonb_agg(jsonb_build_object('t', tipo, 'i', id, 'd', doc)) from tutto.fichas; end if;
  delete from tutto.respaldos where respaldos.n not in (select r.n from tutto.respaldos r order by r.n desc limit 3);
  delete from tutto.fichas where true;
  foreach t in array array['clientes','abonos','pedidos','proyectos'] loop
    insert into tutto.fichas select t, x->>'id', x, nextval('tutto.rev') from jsonb_array_elements(coalesce(datos->t,'[]')) x;
  end loop;
  update tutto.estado set gen = gen + 1, importado = now() where uno;
  select count(*) into n from tutto.fichas;
  insert into tutto.config_historial (quien, texto) values (p.id, 'Trajo los datos de Comanda: '||n||' fichas');
  return jsonb_build_object('fichas', n);
end $$;

-- ---------- Solo para la función "acceso" del servidor ----------
create function public.srv_primera() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from tutto.personas where rol = 'admin' and uid is not null) then return '{"error":"El administrador ya tiene su clave."}'; end if;
  if (select count(*) from tutto.intentos where clase = 'primera' and not ok and hora > now() - interval '15 minutes') >= 5 then return '{"error":"Demasiados intentos. Espera 15 minutos."}'; end if;
  return '{"ok":true}';
end $$;
create function public.srv_intento(clase text, ok boolean) returns void language sql security definer set search_path = '' as $$ insert into tutto.intentos (clase, ok) values ($1, $2) $$;
create function public.srv_canjear(usuario text, codigo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v tutto.personas; begin
  select * into v from tutto.personas x where x.usuario = tutto.clave($1) and x.activo for update;
  if v.id is null or v.codigo is null or v.codigo_vence < now() or v.codigo_fallos >= 5 then return '{"error":"El código no sirve o ya venció. Pide uno nuevo."}'; end if;
  if v.codigo <> encode(sha256(convert_to(tutto.clave($2),'UTF8')),'hex') then update tutto.personas set codigo_fallos = codigo_fallos + 1 where id = v.id; return '{"error":"El código no sirve o ya venció. Pide uno nuevo."}'; end if;
  return jsonb_build_object('id', v.id, 'uid', v.uid, 'usuario', v.usuario);
end $$;
create function public.srv_vincular(persona text, cuenta uuid, usuario text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update tutto.personas p set uid = $2, usuario = tutto.clave($3), codigo = null, codigo_vence = null where p.id = $1 and p.activo;
  insert into tutto.config_historial (quien, texto) values ($1, 'Creó su clave de acceso');
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure s, p.proname n, n.nspname e from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'tutto' or (n.nspname = 'public' and p.proname in ('guardar','leer','guardar_equipo','dar_acceso','importar','srv_primera','srv_intento','srv_canjear','srv_vincular')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.e = 'public' and f.n like 'srv%' then execute format('grant execute on function %s to service_role', f.s); elsif f.e = 'public' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;
revoke all on all tables in schema tutto from anon, authenticated, public;

-- Para revisar los datos cómodamente en el panel de Supabase.
create view tutto.ver_pedidos as select (f.id)::bigint numero, f.doc->>'fecha' fecha, c.doc->>'nombre' cliente, f.doc->>'trabajo' descripcion, (f.doc->>'metros')::numeric metros, f.doc->>'material' material, f.doc->>'estado' estatus, f.doc->>'cuenta' cuenta, (f.doc->>'monto')::numeric monto, coalesce((select sum((x->>'monto')::numeric) from jsonb_array_elements(f.doc->'pagos') x where tutto.vivo(x)),0) pagado from tutto.fichas f left join tutto.fichas c on c.tipo = 'clientes' and c.id = f.doc->>'clienteId' where f.tipo = 'pedidos';
revoke all on tutto.ver_pedidos from anon, authenticated, public;
