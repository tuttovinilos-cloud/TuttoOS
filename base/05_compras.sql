-- Compras: proveedores, materiales (insumos), compras, gastos fijos y sus cortes.
-- Solo los recibe quien tiene el permiso "compras". Nada se borra: se anula, se desactiva o se une.
update tutto.roles set base = base || '{"compras":true}' where id in ('supervisor','contador');

-- Unir dos repetidos solo deja una flecha hacia el que queda. Las compras no se tocan y se puede deshacer.
create function tutto.vigente(t text, i text) returns text language plpgsql stable set search_path = '' as $$
declare s text; n int := 0; begin
  loop select f.doc->>'fusionado' into s from tutto.fichas f where f.tipo = t and f.id = i; exit when s is null or n > 20; i := s; n := n + 1; end loop;
  return i; end $$;
-- Si al crear a la vez cambió un número, lo que apuntaba a él también cambia.
create function tutto.nuevo_id(m jsonb, t text, v jsonb) returns jsonb language sql immutable set search_path = '' as $$ select coalesce(m->(t||'/'||(v#>>'{}')), v) $$;
create function tutto.remapear(m jsonb, t text, b jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case t when 'compras' then b || jsonb_build_object('proveedorId', tutto.nuevo_id(m,'proveedores',b->'proveedorId'), 'lineas', (select coalesce(jsonb_agg(x || jsonb_build_object('materialId', tutto.nuevo_id(m,'insumos',x->'materialId')) order by i),'[]') from jsonb_array_elements(case when jsonb_typeof(b->'lineas') = 'array' then b->'lineas' else '[]' end) with ordinality z(x,i)))
    when 'insumos' then b || jsonb_build_object('proveedores', (select coalesce(jsonb_agg(x || jsonb_build_object('proveedorId', tutto.nuevo_id(m,'proveedores',x->'proveedorId')) order by i),'[]') from jsonb_array_elements(case when jsonb_typeof(b->'proveedores') = 'array' then b->'proveedores' else '[]' end) with ordinality z(x,i)))
    when 'cortes' then b || jsonb_build_object('gastoId', tutto.nuevo_id(m,'gastos',b->'gastoId')) else b end $$;
create function tutto.entre(x jsonb, a numeric, b numeric) returns boolean language sql immutable set search_path = '' as $$ select case when jsonb_typeof(x) = 'number' then (x#>>'{}')::numeric between a and b else false end $$;

create function tutto.compra(p tutto.personas, tip text, a jsonb, b jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare malo constant text := 'Hay un dato que no es válido.'; nom text := tutto.clave(b->>'nombre'); pv text; ks text[]; begin
  if not tutto.puede(p,'compras') then perform tutto.no('No tienes acceso a Compras.'); end if;
  if tutto.vivo(coalesce(a,'{}')) = false then perform tutto.no('Está anulado: ya no se puede cambiar.'); end if;
  ks := array['id','historial'] || case tip when 'proveedores' then array['nombre','rif','telefono','correo','contacto','direccion','nota','activo','fusionado']
    when 'insumos' then array['nombre','categoria','unidad','codigo','stock','stockFecha','favorito','activo','proveedores','fusionado']
    when 'gastos' then array['nombre','categoria','monto','frecuencia','dia','dia2','nota','activo']
    when 'compras' then array['proveedorId','tipo','numero','fecha','estado','pagado','nota','lineas','anulado','emite','creado']
    else array['gastoId','fecha','monto','estado','pagado','nota','anulado','emite','creado'] end;
  if pg_column_size(b) > 200000 or jsonb_typeof(b->'id') is distinct from 'number' or exists (select 1 from jsonb_object_keys(b) x where x <> all (ks))
    or not tutto.hoja(b,'nombre','rif','telefono','correo','contacto','direccion','nota','categoria','unidad','codigo','stockFecha','frecuencia','tipo','numero','fecha','estado','pagado') then perform tutto.no(malo); end if;

  if tip in ('proveedores','insumos','gastos') then
    if nom = '' then perform tutto.no('Escribe el nombre.'); end if;
    if jsonb_typeof(b->'activo') is distinct from 'boolean' then perform tutto.no(malo); end if;
    if b->>'fusionado' is null then
      if exists (select 1 from tutto.fichas f where f.tipo = tip and f.id <> b->>'id' and f.doc->>'fusionado' is null and tutto.clave(f.doc->>'nombre') = nom) then perform tutto.no('Ya existe '||(b->>'nombre')||'.'); end if;
      if tip = 'proveedores' and tutto.clave(b->>'rif') <> '' and exists (select 1 from tutto.fichas f where f.tipo = tip and f.id <> b->>'id' and f.doc->>'fusionado' is null and tutto.clave(f.doc->>'rif') = tutto.clave(b->>'rif')) then perform tutto.no('Ese RIF ya es de otro proveedor.'); end if;
    end if;
    if a->>'fusionado' is distinct from b->>'fusionado' then
      if not tutto.puede(p,'fusionar') then perform tutto.no('Solo el administrador une repetidos.'); end if;
      if b->>'fusionado' is not null and (b->>'fusionado' = b->>'id' or not exists (select 1 from tutto.fichas f where f.tipo = tip and f.id = b->>'fusionado' and f.doc->>'fusionado' is null)) then perform tutto.no('No se pueden unir esos dos.'); end if;
    end if;
    if tip = 'insumos' and (not tutto.num(b->'stock') or jsonb_typeof(b->'favorito') is distinct from 'boolean' or jsonb_typeof(b->'proveedores') is distinct from 'array'
      or exists (select 1 from jsonb_array_elements(b->'proveedores') x where not exists (select 1 from tutto.fichas f where f.tipo = 'proveedores' and f.id = x->>'proveedorId') or not tutto.hoja(x,'codigo','alias'))) then perform tutto.no(malo); end if;
    if tip = 'gastos' and (not tutto.entre(b->'monto',0,10000000) or coalesce(b->>'frecuencia','') not in ('Mensual','Quincenal','Viernes') or not tutto.entre(b->'dia',1,31) or (b->>'frecuencia' = 'Quincenal' and not tutto.entre(b->'dia2',1,31))) then perform tutto.no('Revisa el monto y los días de corte.'); end if;
  else
    if coalesce(b->>'fecha','') !~ '^\d{4}-\d\d-\d\d$' then perform tutto.no('La fecha no es válida.'); end if;
    if coalesce(b->>'estado','') not in ('Pagado','Pendiente') then perform tutto.no(malo); end if;
    b := b || jsonb_build_object('emite', coalesce(a->'emite', to_jsonb(p.id)), 'creado', coalesce(a->'creado', to_jsonb(tutto.ahora())),
      'pagado', case when b->>'estado' = 'Pendiente' then '' when a is null then b->>'fecha' when a->>'estado' = 'Pagado' then coalesce(a->>'pagado','') else tutto.hoy() end);
    if tip = 'cortes' then
      if not tutto.entre(b->'monto',0,10000000) or not exists (select 1 from tutto.fichas f where f.tipo = 'gastos' and f.id = b->>'gastoId') then perform tutto.no(malo); end if;
    else
      if b->>'fecha' > tutto.hoy() then perform tutto.no('La fecha de la compra no puede ser futura.'); end if;
      if coalesce(b->>'tipo','') not in ('F','N') or jsonb_typeof(b->'lineas') is distinct from 'array' then perform tutto.no(malo); end if;
      if not exists (select 1 from tutto.fichas f where f.tipo = 'proveedores' and f.id = b->>'proveedorId') then perform tutto.no('El proveedor no existe.'); end if;
      if jsonb_array_length(b->'lineas') = 0 then perform tutto.no('Añade al menos un material.'); end if;
      if exists (select 1 from jsonb_array_elements(b->'lineas') x where not tutto.entre(x->'cantidad',0.0001,10000000) or not tutto.entre(x->'precio',0,10000000) or not tutto.hoja(x,'codigo','alias','unidad') or not exists (select 1 from tutto.fichas f where f.tipo = 'insumos' and f.id = x->>'materialId')) then perform tutto.no('Revisa los materiales: cantidad mayor que cero y precio válido.'); end if;
      pv := tutto.vigente('proveedores', b->>'proveedorId');
      if b->>'tipo' = 'F' and tutto.clave(b->>'numero') = '' then perform tutto.no('La factura necesita su número.'); end if;
      if b->>'tipo' = 'F' and length((select tutto.clave(f.doc->>'rif') from tutto.fichas f where f.tipo = 'proveedores' and f.id = pv)) < 5 then perform tutto.no('La factura necesita el RIF del proveedor.'); end if;
      if tutto.vivo(b) and tutto.clave(b->>'numero') <> '' and exists (select 1 from tutto.fichas f where f.tipo = 'compras' and f.id <> b->>'id' and tutto.vivo(f.doc) and f.doc->>'tipo' = b->>'tipo' and tutto.clave(f.doc->>'numero') = tutto.clave(b->>'numero') and tutto.vigente('proveedores', f.doc->>'proveedorId') = pv) then perform tutto.no('Ese documento ya está registrado para este proveedor.'); end if;
    end if;
  end if;
  return b || jsonb_build_object('historial', tutto.historial(p, a->'historial', b->'historial'));
end $$;

-- Convierte las tablas de Compras de Comanda. Lo sin número queda vacío y las unidades repetidas se escriben igual.
create function tutto.traer_compras(c jsonb) returns int language plpgsql set search_path = '' as $$
declare n int; begin
  if coalesce(jsonb_array_length(c->'compras_proveedores'),0) = 0 or coalesce(jsonb_array_length(c->'compras_materiales'),0) = 0 or coalesce(jsonb_array_length(c->'compras_notas'),0) = 0 or coalesce(jsonb_array_length(c->'compras_detalle'),0) = 0 then perform tutto.no('No llegaron las compras de Comanda.'); end if;
  delete from tutto.fichas where tipo in ('proveedores','insumos','gastos','compras','cortes');
  insert into tutto.fichas select 'proveedores', x->>'id', jsonb_build_object('id',x->'id','nombre',btrim(x->>'nombre'),'rif',coalesce(x->>'rif',''),'telefono',coalesce(x->>'telefono',''),'correo',coalesce(x->>'correo',''),'contacto','','direccion',coalesce(x->>'direccion',''),'nota',coalesce(x->>'observacion',''),'activo',coalesce((x->>'activo')::boolean,true),'historial','[]'::jsonb), nextval('tutto.rev') from jsonb_array_elements(c->'compras_proveedores') x;
  insert into tutto.fichas select 'insumos', x->>'id', jsonb_build_object('id',x->'id','nombre',btrim(x->>'nombre'),'categoria',coalesce(nullif(btrim(x->>'categoria'),''),'Otro'),
      'unidad', case tutto.clave(x->>'unidad') when 'lamina' then 'Lámina' when 'rollo' then 'Rollo' when 'galon' then 'Galón' when 'unidad' then 'Und' when 'piezas' then 'Pza' when '1pieza' then 'Pza' when '' then 'Und' else btrim(x->>'unidad') end,
      'codigo',coalesce(x->>'codigo',''),'stock',case when coalesce((x->>'stock_actual')::numeric,0) = 0 then null else x->'stock_actual' end,'stockFecha','','favorito',coalesce((x->>'favorito')::boolean,false),'activo',coalesce((x->>'activo')::boolean,true),
      'proveedores',(select coalesce(jsonb_agg(jsonb_build_object('proveedorId',r->'proveedor_id','codigo',coalesce(r->>'codigo_proveedor',''),'alias',coalesce(r->>'alias_proveedor','')) order by (r->>'id')::bigint),'[]') from jsonb_array_elements(coalesce(c->'compras_materiales_proveedores','[]')) r where r->>'material_id' = x->>'id'),'historial','[]'::jsonb), nextval('tutto.rev') from jsonb_array_elements(c->'compras_materiales') x;
  insert into tutto.fichas select 'compras', x->>'id', jsonb_build_object('id',x->'id','proveedorId',x->'proveedor_id','tipo',case when upper(x->>'tipo_documento') = 'F' then 'F' else 'N' end,'numero',case when x->>'nro_nota' like 'SIN-NRO-%' then '' else btrim(coalesce(x->>'nro_nota','')) end,'fecha',left(x->>'fecha',10),
      'estado',case when x->>'estado' ilike 'pag%' then 'Pagado' else 'Pendiente' end,'pagado','','nota',coalesce(x->>'observacion',''),'emite',coalesce(x->>'creado_por',''),'creado',(extract(epoch from (x->>'created_at')::timestamptz)*1000)::bigint,
      'lineas',(select coalesce(jsonb_agg(jsonb_build_object('materialId',d->'material_id','codigo',coalesce(d->>'codigo',''),'alias',coalesce(d->>'alias_proveedor',''),'unidad',coalesce(d->>'unidad',''),'cantidad',d->'cantidad','precio',d->'precio_unitario') order by (d->>'id')::bigint),'[]') from jsonb_array_elements(c->'compras_detalle') d where d->>'nota_id' = x->>'id'),'historial','[]'::jsonb), nextval('tutto.rev') from jsonb_array_elements(c->'compras_notas') x;
  insert into tutto.fichas select 'gastos', x->>'id', jsonb_build_object('id',x->'id','nombre',btrim(x->>'nombre'),'categoria',coalesce(x->>'categoria','Otros'),'monto',x->'monto_base','frecuencia',x->>'frecuencia','dia',coalesce(x->'dia_pago','1'),'dia2',case when x->>'frecuencia' = 'Quincenal' then coalesce(nullif(x->'dia_pago_2','null'),'30') end,'nota',coalesce(x->>'observacion',''),'activo',coalesce((x->>'activo')::boolean,true),'historial','[]'::jsonb), nextval('tutto.rev') from jsonb_array_elements(coalesce(c->'gastos_fijos','[]')) x;
  insert into tutto.fichas select 'cortes', x->>'id', jsonb_build_object('id',x->'id','gastoId',x->'gasto_fijo_id','fecha',left(coalesce(x->>'fecha_vencimiento',x->>'periodo'),10),'monto',x->'monto','estado',case when x->>'estado' ilike 'pag%' then 'Pagado' else 'Pendiente' end,'pagado',left(coalesce(x->>'fecha_pago',''),10),'nota',coalesce(x->>'observacion',''),'emite','','creado',(extract(epoch from (x->>'created_at')::timestamptz)*1000)::bigint,'historial','[]'::jsonb), nextval('tutto.rev') from jsonb_array_elements(coalesce(c->'gastos_fijos_pagos','[]')) x;
  select count(*) into n from tutto.fichas where tipo in ('proveedores','insumos','gastos','compras','cortes');
  return n;
end $$;

-- guardar, leer e importar aprenden los tipos nuevos. Si algún texto no está, se detiene todo.
do $$ declare s text; q text[]; l constant text := $x$'proveedores','insumos','gastos','compras','cortes'$x$; begin
  s := pg_get_functiondef('public.guardar(uuid,jsonb)'::regprocedure);
  foreach q slice 1 in array array[
    [$x$array['clientes','abonos','pedidos','proyectos','fusiones']$x$, $x$array['clientes','abonos','pedidos','proyectos','fusiones',$x$||l||']'],
    [$x$c.t not in ('clientes','pedidos','proyectos','abonos','fusiones')$x$, $x$c.t not in ('clientes','pedidos','proyectos','abonos','fusiones',$x$||l||')'],
    ['    if c.r is null then', $x$    if c.t in ('compras','insumos','cortes') then b := tutto.remapear(mapa, c.t, b); end if;
    if c.r is null then$x$],
    [$x$elsif c.t in ('clientes','pedidos') then$x$, $x$elsif c.t in ('clientes','pedidos',$x$||l||') then'],
    [$x$if c.t = 'clientes' then mapa := mapa || jsonb_build_object(c.i, r); end if;$x$, $x$if c.t = 'clientes' then mapa := mapa || jsonb_build_object(c.i, r); elsif c.t in ('proveedores','insumos','gastos') then mapa := mapa || jsonb_build_object(c.t||'/'||c.i, r); end if;$x$],
    [$x$elsif c.t in ('clientes','pedidos','proyectos') and$x$, $x$elsif c.t in ('clientes','pedidos','proyectos',$x$||l||') and'],
    [$x$b := case c.t when 'clientes' then tutto.cliente(p, a, b) when 'abonos' then$x$, 'b := case when c.t in ('||l||$x$) then tutto.compra(p, c.t, a, b) when c.t = 'clientes' then tutto.cliente(p, a, b) when c.t = 'abonos' then$x$],
    [$x$when 'fusiones' then b else$x$, $x$when c.t = 'fusiones' then b else$x$]] loop
    if strpos(s, q[1]) = 0 then raise exception 'guardar cambió: %', q[1]; end if; s := replace(s, q[1], q[2]); end loop;
  execute s;
  s := pg_get_functiondef('public.leer(bigint,integer)'::regprocedure);
  if strpos(s, 'where f.rev > desde)') = 0 then raise exception 'leer cambió'; end if;
  execute replace(s, 'where f.rev > desde)', 'where f.rev > desde and (tutto.puede(p,''compras'') or f.tipo not in ('||l||')))');
  s := pg_get_functiondef('public.importar(jsonb)'::regprocedure);
  foreach q slice 1 in array array[['delete from tutto.fichas where true;', 'delete from tutto.fichas where tipo not in ('||l||');'], ['  update tutto.estado set gen', '  if datos ? ''compras'' then perform tutto.traer_compras(datos->''compras''); end if;
  update tutto.estado set gen']] loop
    if strpos(s, q[1]) = 0 then raise exception 'importar cambió'; end if; s := replace(s, q[1], q[2]); end loop;
  execute s;
  for s in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'tutto' loop execute format('revoke all on function %s from public, anon, authenticated', s); end loop;
end $$;
