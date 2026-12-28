-- Las páginas se autorizan por persona, no por rol: sin permiso no se abre ninguna, y la base no manda sus datos.
update tutto.roles set base = base - array['pedidos','proyectos','clientes','compras','estadisticas'], cambios = cambios - array['pedidos','proyectos','clientes','compras','estadisticas'] where id <> 'admin';

-- Qué recibe cada quien. Clientes y Estadística necesitan pedidos y proyectos para sacar las cuentas.
create function tutto.tipos(p tutto.personas) returns text[] language sql stable set search_path = '' as $$
  with x as (select tutto.puede(p,'pedidos') ped, tutto.puede(p,'proyectos') pro, tutto.puede(p,'clientes') cli, tutto.puede(p,'compras') com, tutto.puede(p,'estadisticas') est)
  select array(select v.t from x, lateral (values ('pedidos', ped or cli or est), ('proyectos', pro or cli or est), ('clientes', ped or pro or cli or est), ('abonos', ped or pro or cli or est), ('fusiones', cli),
    ('proveedores', com), ('insumos', com), ('gastos', com), ('compras', com), ('cortes', com)) v(t, si) where si) $$;

do $$ declare s text; a text; b text; begin
  s := pg_get_functiondef('public.leer(bigint,integer)'::regprocedure);
  a := $x$and (tutto.puede(p,'compras') or f.tipo not in ('proveedores','insumos','gastos','compras','cortes'))$x$;
  if strpos(s, a) = 0 then raise exception 'leer cambió'; end if;
  execute replace(s, a, 'and f.tipo = any ((select tutto.tipos(p))::text[])');
  s := pg_get_functiondef('public.guardar(uuid,jsonb)'::regprocedure);
  a := 'b := c.d; nid := c.i; a := null;';
  -- Un pedido se crea desde su página; desde Clientes solo se le registran pagos.
  b := a || $x$
    if not (c.t = any (tutto.tipos(p))) or (c.t in ('pedidos','proyectos') and not tutto.puede(p, c.t) and (c.r is null or not tutto.puede(p,'clientes'))) then perform tutto.no('No tienes permiso para eso.'); end if;$x$;
  if strpos(s, a) = 0 then raise exception 'guardar cambió'; end if;
  execute replace(s, a, b);
end $$;
revoke all on function tutto.tipos(tutto.personas) from public, anon, authenticated;
