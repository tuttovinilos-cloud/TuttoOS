-- Los nombres que se ofrecen en la pantalla de entrada, igual que en Comanda. No da ningún otro dato.
create function public.usuarios() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('nombre', p.nombre, 'usuario', coalesce(p.usuario, tutto.clave(p.nombre)), 'listo', p.uid is not null, 'admin', p.rol = 'admin') order by p.orden), '[]') from tutto.personas p where p.activo $$;
revoke all on function public.usuarios() from public;
grant execute on function public.usuarios() to anon, authenticated;
