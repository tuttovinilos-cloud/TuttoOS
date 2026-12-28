-- Base de TuttoOS. Nadie toca las tablas: todo pasa por funciones que revisan permisos.
create schema if not exists tutto;
revoke all on schema tutto from public;
create sequence tutto.rev;

create table tutto.roles (id text primary key, nombre text not null, base jsonb not null, cambios jsonb not null default '{}');
create table tutto.personas (
  id text primary key, nombre text not null, rol text not null references tutto.roles(id), activo boolean not null default true,
  telefono text not null default '', nota text not null default '', extra jsonb not null default '{}', tardes jsonb not null default '{}',
  uid uuid unique, usuario text unique, codigo text, codigo_vence timestamptz, codigo_fallos int not null default 0, orden serial);
create unique index un_solo_admin on tutto.personas (rol) where rol = 'admin';
-- tipo: clientes, pedidos, proyectos, abonos o fusiones. doc es la ficha completa.
create table tutto.fichas (tipo text not null, id text not null, doc jsonb not null, rev bigint not null, primary key (tipo, id));
create index fichas_rev on tutto.fichas (rev);
-- Auditoría: cada cambio con su antes y su después. No se edita ni se borra.
create table tutto.auditoria (n bigserial primary key, hora timestamptz not null default now(), quien text not null, tipo text not null, ficha text not null, antes jsonb, despues jsonb);
create index auditoria_ficha on tutto.auditoria (tipo, ficha);
create table tutto.operaciones (op uuid primary key, quien text not null, hora timestamptz not null default now(), resultado jsonb not null);
create table tutto.respaldos (n serial primary key, hora timestamptz not null default now(), motivo text not null, fichas jsonb not null);
create table tutto.config_historial (n bigserial primary key, hora timestamptz not null default now(), quien text not null, texto text not null);
create table tutto.intentos (n bigserial primary key, hora timestamptz not null default now(), clase text not null, ok boolean not null);
create table tutto.estado (uno boolean primary key default true check (uno), etapa text not null default 'prueba', gen int not null default 1, importado timestamptz);
insert into tutto.estado default values;
do $$ declare t text; begin
  foreach t in array array['roles','personas','fichas','auditoria','operaciones','respaldos','config_historial','intentos','estado'] loop execute format('alter table tutto.%I enable row level security', t); end loop;
end $$;

insert into tutto.roles (id, nombre, base) values
 ('admin','Administrador','{}'),
 ('supervisor','Supervisor','{"crear":true,"operador":true,"metros":true,"precio":true,"estado":true,"datos":true,"pasos":true,"confirmar":true,"anular":true,"clientes":true,"desactivar":true}'),
 ('ventas','Ventas','{"crear":true,"clientes":true}'), ('contador','Contador','{"confirmar":true,"clientes":true}'),
 ('operador','Operador','{"crear":true,"operador":true,"metros":true,"estado":true,"pasos":true}'),
 ('disenador','Diseñador','{"crear":true,"pasos":true}'), ('marketing','Marketing','{"crear":true}'), ('empleado','Empleado','{"crear":true,"pasos":true}');

-- ---------- Ayudas ----------
create function tutto.clave(t text) returns text language sql immutable set search_path = '' as $$ select regexp_replace(normalize(lower(coalesce(t,'')), NFD), '[^a-z0-9]', '', 'g') $$;
create function tutto.no(t text) returns void language plpgsql set search_path = '' as $$ begin raise exception '%', t using errcode = 'P0001'; end $$;
create function tutto.yo() returns tutto.personas language plpgsql stable set search_path = '' as $$
declare p tutto.personas; begin
  select * into p from tutto.personas where uid = auth.uid() and activo;
  if p.id is null then raise exception 'No tienes acceso.' using errcode = '42501'; end if;
  return p; end $$;
create function tutto.puede(p tutto.personas, k text) returns boolean language sql stable set search_path = '' as $$
  select p.rol = 'admin' or (k not in ('fusionar','config') and coalesce((p.extra->>k)::boolean, (select coalesce((r.cambios->>k)::boolean, (r.base->>k)::boolean) from tutto.roles r where r.id = p.rol), false)) $$;
create function tutto.ahora() returns bigint language sql stable set search_path = '' as $$ select (extract(epoch from clock_timestamp())*1000)::bigint $$;
create function tutto.hoy() returns text language sql stable set search_path = '' as $$ select to_char(now() at time zone 'America/Caracas','YYYY-MM-DD') $$;
create function tutto.vivo(x jsonb) returns boolean language sql immutable set search_path = '' as $$ select not coalesce((x->>'anulado')::boolean, false) $$;

-- Lo nuevo del historial lleva el autor y la hora que pone la base. Lo viejo no se toca.
create function tutto.historial(p tutto.personas, viejo jsonb, nuevo jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare n int; begin
  viejo := coalesce(viejo, '[]'); nuevo := coalesce(nuevo, '[]'); n := jsonb_array_length(nuevo) - jsonb_array_length(viejo);
  if n <= 0 then return viejo; end if;
  if n > 200 then perform tutto.no('Demasiados cambios a la vez.'); end if;
  return (select jsonb_agg(jsonb_build_object('hora', tutto.ahora(), 'rol', p.id, 'texto', left(x->>'texto', 600)) order by i) from jsonb_array_elements(nuevo) with ordinality t(x,i) where i <= n) || viejo;
end $$;

-- Una referencia no se puede usar dos veces con el mismo método y banco.
create function tutto.revisar_ref(x jsonb) returns void language plpgsql stable set search_path = '' as $$
declare donde text; begin
  if tutto.clave(x->>'ref') = '' then return; end if;
  select case when f.tipo = 'proyectos' then 'P-'||(f.doc->>'numero') when f.tipo = 'pedidos' then '#'||f.id else 'un abono' end into donde
  from tutto.fichas f left join lateral jsonb_array_elements(case when f.tipo in ('pedidos','proyectos') then f.doc->'pagos' else jsonb_build_array(f.doc || jsonb_build_object('grupo', f.id)) end) y on true
  where f.tipo in ('pedidos','proyectos','abonos') and tutto.vivo(y) and y->>'grupo' <> x->>'grupo' and y->>'metodo' = x->>'metodo' and tutto.clave(y->>'ref') = tutto.clave(x->>'ref') and tutto.clave(y->>'banco') = tutto.clave(x->>'banco') limit 1;
  if donde is not null then perform tutto.no('Esa referencia ya está registrada en '||donde||'.'); end if;
end $$;

-- Anular y confirmar es lo único que puede cambiar en un pago ya guardado.
create function tutto.cambio_pago(p tutto.personas, a jsonb, b jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if not tutto.vivo(a) then return a; end if;
  if coalesce((b->>'anulado')::boolean, false) then
    if not tutto.puede(p,'anular') then perform tutto.no('No puedes anular pagos.'); end if;
    a := a || jsonb_build_object('anulado', true, 'anulo', p.id);
  elsif coalesce((b->>'confirmado')::boolean, false) and not coalesce((a->>'confirmado')::boolean, false) then
    if not tutto.puede(p,'confirmar') then perform tutto.no('No puedes confirmar pagos.'); end if;
    if a->>'quien' = p.id then perform tutto.no('No puedes confirmar un pago que recibiste tú.'); end if;
    a := a || jsonb_build_object('confirmado', true, 'confirmo', p.id);
  end if;
  return a;
end $$;
create function tutto.revisar_monto(x jsonb) returns void language plpgsql stable set search_path = '' as $$ begin
  if jsonb_typeof(x->'monto') <> 'number' or (x->>'monto')::numeric <= 0 or (x->>'monto')::numeric > 10000000 then perform tutto.no('El monto del pago no es válido.'); end if;
  if coalesce(x->>'grupo','') !~ '^[A-Za-z0-9-]{1,40}$' or not tutto.num(x->'tasa') then perform tutto.no('El pago no es válido.'); end if;
  if coalesce(x->>'metodo','') = '' or coalesce(x->>'grupo', x->>'id','') = '' then perform tutto.no('El pago está incompleto.'); end if;
  if coalesce(x->>'fecha','') !~ '^\d{4}-\d\d-\d\d$' or x->>'fecha' > tutto.hoy() then perform tutto.no('La fecha del pago no es válida.'); end if;
end $$;

create function tutto.pagos(p tutto.personas, doc jsonb, viejo jsonb, nuevo jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare r jsonb := '[]'; a jsonb; b jsonb; ab jsonb; i int; n int; begin
  viejo := coalesce(viejo,'[]'); nuevo := coalesce(nuevo,'[]'); n := jsonb_array_length(viejo);
  if jsonb_array_length(nuevo) < n then perform tutto.no('Los pagos no se borran: se anulan.'); end if;
  for i in 0..jsonb_array_length(nuevo)-1 loop
    b := nuevo->i;
    if i < n then
      a := viejo->i;
      if a->>'grupo' <> b->>'grupo' then perform tutto.no('Los pagos no coinciden. Actualiza la página.'); end if;
      r := r || jsonb_build_array(tutto.cambio_pago(p, a, b)); continue;
    end if;
    select f.doc into ab from tutto.fichas f where f.tipo = 'abonos' and f.id = b->>'grupo';
    if ab is not null then
      if ab->>'clienteId' <> doc->>'clienteId' or ab->>'cuenta' <> doc->>'cuenta' then perform tutto.no('El abono es de otro cliente o de otra cuenta.'); end if;
      if jsonb_typeof(b->'monto') <> 'number' or (b->>'monto')::numeric <= 0 then perform tutto.no('El monto del pago no es válido.'); end if;
      b := (ab - 'id' - 'clienteId' - 'cuenta') || jsonb_build_object('grupo', b->>'grupo', 'monto', b->'monto');
    elsif b->>'metodo' = 'Traslado' then
      if coalesce(b->>'grupo','') !~ '^T[a-z0-9]{1,40}$' then perform tutto.no('El pago no es válido.'); end if;
      if jsonb_typeof(b->'monto') <> 'number' then perform tutto.no('El monto del pago no es válido.'); end if;
      b := jsonb_build_object('grupo', b->>'grupo', 'monto', b->'monto', 'metodo','Traslado','banco','','ref','','nota','','fecha', tutto.hoy(), 'tasa', null, 'quien', p.id, 'hora', tutto.ahora(), 'confirmado', true);
    else
      perform tutto.revisar_monto(b); perform tutto.revisar_ref(b);
      b := jsonb_build_object('grupo', b->>'grupo', 'monto', b->'monto', 'metodo', left(b->>'metodo',60), 'banco', left(coalesce(b->>'banco',''),60), 'ref', left(coalesce(b->>'ref',''),60), 'nota', left(coalesce(b->>'nota',''),200), 'fecha', b->>'fecha', 'tasa', b->'tasa', 'quien', p.id, 'hora', tutto.ahora(), 'confirmado', false);
    end if;
    r := r || jsonb_build_array(b || jsonb_build_object('id', i + 1));
  end loop;
  return r;
end $$;

-- Pasos hechos: los que ya estaban conservan quién y cuándo; los nuevos los firma quien los marca.
create function tutto.trabajos(p tutto.personas, viejo jsonb, nuevo jsonb) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(t.x || jsonb_build_object('hechos', coalesce((select jsonb_object_agg(h.k, coalesce(v.x->'hechos'->h.k, jsonb_build_object('quien', p.id, 'hora', tutto.ahora()))) from jsonb_object_keys(coalesce(t.x->'hechos','{}')) h(k)), '{}')) order by t.i), '[]')
  from jsonb_array_elements(coalesce(nuevo,'[]')) with ordinality t(x,i) left join lateral (select y x from jsonb_array_elements(coalesce(viejo,'[]')) y where y->>'id' = t.x->>'id' limit 1) v on true $$;
create function tutto.sin(l jsonb, variadic ks text[]) returns jsonb language sql immutable set search_path = '' as $$ select coalesce(jsonb_agg(x - ks order by i), '[]') from jsonb_array_elements(coalesce(l,'[]')) with ordinality t(x,i) $$;

create function tutto.num(x jsonb) returns boolean language sql immutable set search_path = '' as $$ select coalesce(jsonb_typeof(x),'null') in ('null','number') $$;
create function tutto.fecha(x text) returns boolean language sql immutable set search_path = '' as $$ select coalesce(x,'') = '' or x ~ '^\d{4}-\d\d-\d\d$' $$;
create function tutto.hoja(d jsonb, variadic ks text[]) returns boolean language sql immutable set search_path = '' as $$ select coalesce(bool_and(jsonb_typeof(d->k) in ('string','null')), true) from unnest(ks) k where d ? k $$;

-- ---------- Pedidos y proyectos ----------
create function tutto.cobrable(p tutto.personas, tip text, a jsonb, b jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare k text; dat boolean; mio boolean; act boolean; suma numeric; m numeric; pr numeric;
  datos_k text[] := array['trabajo','material','impresion','entrega','tipoEntrega','nombre','expres','clienteId','sucursalId'];
begin
  if a is null then
    if not tutto.puede(p,'crear') then perform tutto.no('No puedes montar pedidos ni proyectos.'); end if;
    b := b || jsonb_build_object('emite', p.id, 'creado', tutto.ahora());
    if tip = 'pedidos' then b := b || '{"propuesta":null}'; else b := b || '{"clase":"proyecto"}'; end if;
    if not tutto.puede(p,'operador') then b := b || jsonb_build_object('operador', p.nombre); end if;
    if tip = 'pedidos' and not tutto.puede(p,'metros') and jsonb_typeof(b->'metros') = 'number' then perform tutto.no('No puedes poner los metros.'); end if;
    if not tutto.puede(p,'precio') and (jsonb_typeof(b->'monto') = 'number' or jsonb_path_exists(b, '$.trabajos[*].monto ? (@ > 0)')) then perform tutto.no('No puedes poner montos.'); end if;
  else
    mio := a->>'emite' = p.id; act := exists (select 1 from jsonb_array_elements(a->'pagos') x where tutto.vivo(x));
    dat := tutto.puede(p,'datos') or (mio and tutto.ahora() - (a->>'creado')::bigint < 330000);
    b := b || jsonb_build_object('id', a->'id', 'emite', a->'emite', 'creado', a->'creado', 'fecha', a->'fecha');
    if tip = 'proyectos' then b := b || jsonb_build_object('clase','proyecto','numero', a->'numero'); end if;
    for k in select x from (select jsonb_object_keys(a) x union select jsonb_object_keys(b)) z where a->x is distinct from b->x and x not in ('historial','pagos') loop
      if k = any (datos_k) then
        if not dat then perform tutto.no('Pasaron los 5 minutos. Pide el cambio a un supervisor.'); end if;
        if k = 'clienteId' and act and not tutto.puede(p,'fusionar') then perform tutto.no('Ya tiene pagos. Anúlalos antes de pasarlo a otro cliente.'); end if;
      elsif k = 'estado' then
        if not (tutto.puede(p,'estado') or mio or (tip = 'proyectos' and tutto.puede(p,'pasos') and a->>'estado' = 'Solicitud' and b->>'estado' = 'En curso')) then perform tutto.no('No puedes cambiar este estatus.'); end if;
      elsif k = 'operador' then if not tutto.puede(p,'operador') then perform tutto.no('No puedes cambiar el operador.'); end if;
      elsif k = 'metros' then
        if not tutto.puede(p,'metros') and not tutto.puede(p,'precio') then perform tutto.no('No puedes cambiar los metros.'); end if;
        if act and jsonb_typeof(a->'precio') = 'number' and not tutto.puede(p,'precio') then perform tutto.no('Ya tiene pagos: el cambio de metros necesita aprobación.'); end if;
      elsif k = 'propuesta' then if not tutto.puede(p,'metros') and not tutto.puede(p,'precio') then perform tutto.no('No puedes proponer metros.'); end if;
      elsif k in ('monto','precio') then
        if not tutto.puede(p,'precio') then
          m := case when jsonb_typeof(b->'monto') = 'number' then (b->>'monto')::numeric end; pr := case when jsonb_typeof(b->'precio') = 'number' then (b->>'precio')::numeric end;
          if tip = 'pedidos' then
            -- Al cambiar metros se recalcula solo; no es poner un precio.
            if not ((k = 'monto' and a->'precio' = b->'precio' and jsonb_typeof(b->'metros') = 'number' and a->'metros' is distinct from b->'metros' and abs(m - round((b->>'metros')::numeric * pr, 2)) <= 0.01)
              or (k = 'precio' and jsonb_typeof(a->'precio') is distinct from 'number' and a->'monto' = b->'monto' and jsonb_typeof(b->'metros') = 'number' and abs(pr * (b->>'metros')::numeric - m) <= 0.01)) then perform tutto.no('No puedes cambiar el monto.'); end if;
          else
            select sum((x->>'monto')::numeric) into suma from jsonb_array_elements(b->'trabajos') x where jsonb_typeof(x->'monto') = 'number';
            if not dat or coalesce(m,0) <> coalesce(suma,0) then perform tutto.no('No puedes cambiar el monto.'); end if;
          end if;
        end if;
      elsif k = 'cuenta' then if not tutto.puede(p,'precio') then perform tutto.no('No puedes cambiar la cuenta.'); end if; if act then perform tutto.no('Ya tiene pagos: no se puede cambiar de cuenta.'); end if;
      elsif k = 'trabajos' and tip = 'proyectos' then
        if tutto.sin(a->k,'hechos') is distinct from tutto.sin(b->k,'hechos') and not dat then perform tutto.no('Pasaron los 5 minutos. Pide el cambio a un supervisor.'); end if;
        if not dat and not tutto.puede(p,'pasos') then perform tutto.no('No puedes marcar pasos.'); end if;
        if not tutto.puede(p,'precio') and exists (select 1 from jsonb_array_elements(b->k) x where jsonb_typeof(x->'monto') = 'number' and not exists (select 1 from jsonb_array_elements(a->k) y where y->>'id' = x->>'id' and y->'monto' = x->'monto')) then
          if not (coalesce((a->>'expres')::boolean,false) and exists (select 1 from jsonb_array_elements(b->k) x where x->'monto' = a->'monto')) then perform tutto.no('No puedes cambiar montos.'); end if;
        end if;
      elsif k = 'seguimiento' and tip = 'proyectos' then null;
      else perform tutto.no('Dato no permitido: '||k); end if;
    end loop;
  end if;
  -- Cada dato con su forma: nada raro entra a la base.
  if pg_column_size(b) > 200000 or not (tutto.num(b->'monto') and tutto.num(b->'precio') and tutto.num(b->'metros') and tutto.num(b->'propuesta') and tutto.num(b->'sucursalId') and tutto.num(b->'numero') and tutto.fecha(b->>'fecha') and tutto.fecha(b->>'entrega')
    and tutto.hoja(b,'trabajo','nombre','material','impresion','tipoEntrega','operador','estado','cuenta')) or jsonb_typeof(b->'id') <> 'number' or jsonb_typeof(b->'clienteId') is distinct from 'number'
    or (tip = 'proyectos' and (jsonb_typeof(b->'trabajos') is distinct from 'array' or (b->>'id')::bigint <> 900000 + (b->>'numero')::bigint or not tutto.fecha(b->'seguimiento'->>'fecha')
      or exists (select 1 from jsonb_array_elements(b->'trabajos') x where jsonb_typeof(x->'id') is distinct from 'number' or jsonb_typeof(x->'cantidad') is distinct from 'number' or not tutto.num(x->'monto') or (x->>'monto')::numeric < 0 or jsonb_typeof(x->'manuales') is distinct from 'array'))) then perform tutto.no('Hay un dato que no es válido.'); end if;
  if coalesce(b->>'estado','') not in ('Solicitud','En curso','Revisado','Listo') or coalesce(b->>'cuenta','') not in ('USD','BCV') then perform tutto.no('Estatus o cuenta no válidos.'); end if;
  if jsonb_typeof(b->'monto') = 'number' and ((b->>'monto')::numeric < 0 or (b->>'monto')::numeric > 10000000) then perform tutto.no('El monto no es válido.'); end if;
  if tip = 'pedidos' and jsonb_typeof(b->'metros') = 'number' and (b->>'metros')::numeric <= 0 then perform tutto.no('Los metros deben ser mayores que cero.'); end if;
  if not exists (select 1 from tutto.fichas f where f.tipo = 'clientes' and f.id = b->>'clienteId') then perform tutto.no('El cliente no existe.'); end if;
  if tip = 'proyectos' then b := b || jsonb_build_object('trabajos', tutto.trabajos(p, a->'trabajos', b->'trabajos')); end if;
  return b || jsonb_build_object('pagos', tutto.pagos(p, b, a->'pagos', b->'pagos'), 'historial', tutto.historial(p, a->'historial', b->'historial'));
end $$;

-- ---------- Clientes ----------
create function tutto.basico(d jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select d || '{"razon":"","rif":"","contacto":"","telefono":"","correo":"","direccion":"","notas":"","historial":[]}' || jsonb_build_object('sucursales', (select coalesce(jsonb_agg(x || '{"razon":"","rif":"","contacto":"","telefono":"","correo":"","direccion":""}' order by i),'[]') from jsonb_array_elements(coalesce(d->'sucursales','[]')) with ordinality t(x,i))) $$;
create function tutto.cliente(p tutto.personas, a jsonb, b jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare k text; nom text := tutto.clave(b->>'nombre'); begin
  if nom = '' then perform tutto.no('Escribe el nombre del cliente.'); end if;
  if pg_column_size(b) > 200000 or jsonb_typeof(b->'id') <> 'number' or jsonb_typeof(b->'activo') is distinct from 'boolean' or jsonb_typeof(b->'sucursales') is distinct from 'array' or not tutto.hoja(b,'nombre','razon','rif','contacto','telefono','correo','direccion','notas') or exists (select 1 from jsonb_array_elements(b->'sucursales') x where jsonb_typeof(x->'id') is distinct from 'number') then perform tutto.no('Hay un dato que no es válido.'); end if;
  if a is null then
    if not tutto.puede(p,'crear') and not tutto.puede(p,'clientes') then perform tutto.no('No puedes crear clientes.'); end if;
    if exists (select 1 from tutto.fichas f where f.tipo = 'clientes' and not f.doc ? 'fusionado' and tutto.clave(f.doc->>'nombre') = nom) then perform tutto.no('Ya existe '||(b->>'nombre')||'.'); end if;
    return b || jsonb_build_object('historial', tutto.historial(p, '[]', b->'historial'));
  end if;
  if not tutto.puede(p,'clientes') then
    -- Quien no entra a Clientes solo puede reactivarlo al montar un pedido.
    if not coalesce((b->>'activo')::boolean,false) then perform tutto.no('No puedes cambiar clientes.'); end if;
    return a || jsonb_build_object('activo', true, 'historial', tutto.historial(p, '[]', b->'historial') || (a->'historial'),
      'sucursales', (select coalesce(jsonb_agg(x || jsonb_build_object('activa', (x->>'activa')::boolean or exists (select 1 from jsonb_array_elements(b->'sucursales') y where y->>'id' = x->>'id' and (y->>'activa')::boolean)) order by i),'[]') from jsonb_array_elements(a->'sucursales') with ordinality t(x,i)));
  end if;
  for k in select x from (select jsonb_object_keys(a) x union select jsonb_object_keys(b)) z where a->x is distinct from b->x and x <> 'historial' loop
    if k = 'activo' then if b->>k = 'false' and not tutto.puede(p,'desactivar') then perform tutto.no('No puedes desactivar clientes.'); end if;
    elsif k in ('fusionado','fusionadoSuc') then if not tutto.puede(p,'fusionar') then perform tutto.no('Solo el administrador fusiona.'); end if;
    elsif k not in ('nombre','razon','rif','contacto','telefono','correo','direccion','notas','sucursales') then perform tutto.no('Dato no permitido: '||k); end if;
  end loop;
  if tutto.clave(a->>'nombre') <> nom and exists (select 1 from tutto.fichas f where f.tipo = 'clientes' and f.id <> a->>'id' and not f.doc ? 'fusionado' and tutto.clave(f.doc->>'nombre') = nom) then perform tutto.no('Ya existe '||(b->>'nombre')||'.'); end if;
  return b || jsonb_build_object('id', a->'id', 'historial', tutto.historial(p, a->'historial', b->'historial'));
end $$;

create function tutto.abono(p tutto.personas, a jsonb, b jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if a is null then
    if not tutto.puede(p,'clientes') then perform tutto.no('No puedes registrar abonos generales.'); end if;
    b := b || jsonb_build_object('grupo', b->>'id'); perform tutto.revisar_monto(b); perform tutto.revisar_ref(b);
    if coalesce(b->>'cuenta','') not in ('USD','BCV') then perform tutto.no('La cuenta no es válida.'); end if;
    if not exists (select 1 from tutto.fichas f where f.tipo = 'clientes' and f.id = b->>'clienteId') then perform tutto.no('El cliente no existe.'); end if;
    return jsonb_build_object('id', b->>'id', 'clienteId', b->'clienteId', 'cuenta', b->>'cuenta', 'monto', b->'monto', 'metodo', left(b->>'metodo',60), 'banco', left(coalesce(b->>'banco',''),60), 'ref', left(coalesce(b->>'ref',''),60), 'nota', left(coalesce(b->>'nota',''),200), 'fecha', b->>'fecha', 'tasa', b->'tasa', 'quien', p.id, 'hora', tutto.ahora(), 'confirmado', false);
  end if;
  if a->'clienteId' is distinct from b->'clienteId' then
    if not tutto.puede(p,'fusionar') then perform tutto.no('No puedes mover abonos de cliente.'); end if;
    a := a || jsonb_build_object('clienteId', b->'clienteId');
  end if;
  return tutto.cambio_pago(p, a, b);
end $$;

-- Lo que debe cuadrar al final, sin importar quién lo pida.
create function tutto.cuadrar(abonos text[], traslados text[]) returns void language plpgsql stable set search_path = '' as $$
declare r record; begin
  for r in select f.doc d, coalesce(s.t,0) t, coalesce(s.otros,0) otros from tutto.fichas f left join lateral (
      select sum((x->>'monto')::numeric) t, count(*) filter (where c.doc->>'clienteId' <> f.doc->>'clienteId' or c.doc->>'cuenta' <> f.doc->>'cuenta') otros
      from tutto.fichas c, jsonb_array_elements(c.doc->'pagos') x where c.tipo in ('pedidos','proyectos') and x->>'grupo' = f.id and tutto.vivo(x)) s on true
    where f.tipo = 'abonos' and f.id = any (abonos) loop
    if not tutto.vivo(r.d) and r.t <> 0 then perform tutto.no('Un abono anulado sigue aplicado a pedidos.'); end if;
    if r.t > (r.d->>'monto')::numeric then perform tutto.no('El abono reparte más de lo recibido.'); end if;
    if r.otros > 0 then perform tutto.no('El abono quedó repartido entre clientes distintos.'); end if;
  end loop;
  for r in select x->>'grupo' g, sum((x->>'monto')::numeric) t, count(distinct c.doc->>'clienteId') n, count(distinct c.doc->>'cuenta') m, count(*) filter (where tutto.vivo(x)) v, count(*) q
    from tutto.fichas c, jsonb_array_elements(c.doc->'pagos') x where c.tipo in ('pedidos','proyectos') and x->>'metodo' = 'Traslado' and x->>'grupo' = any (traslados) group by 1 loop
    if r.t <> 0 or r.n <> 1 or r.m <> 1 or r.v not in (0, r.q) then perform tutto.no('El saldo a favor no cuadra.'); end if;
  end loop;
end $$;
