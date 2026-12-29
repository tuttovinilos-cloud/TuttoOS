-- El administrador puede ponerle una clave a cualquiera de su equipo. Queda anotado quién lo hizo.
create function public.srv_poner(cuenta uuid, persona text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p tutto.personas; v tutto.personas; u text; begin
  select * into p from tutto.personas x where x.uid = $1 and x.activo and x.rol = 'admin';
  if p.id is null then return '{"error":"Solo el administrador puede poner claves."}'; end if;
  select * into v from tutto.personas x where x.id = $2 and x.activo and x.rol <> 'admin';
  if v.id is null then return '{"error":"Esa persona no está activa."}'; end if;
  u := coalesce(v.usuario, tutto.clave(v.nombre)); if exists (select 1 from tutto.personas x where x.usuario = u and x.id <> v.id) then u := u || v.orden; end if;
  return jsonb_build_object('id', v.id, 'uid', v.uid, 'usuario', u, 'autor', p.id);
end $$;

-- Una clave nueva cierra las sesiones de esa persona y anula sus Face ID o huellas.
drop function public.srv_vincular(text, uuid, text);
create function public.srv_vincular(persona text, cuenta uuid, usuario text, autor text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from tutto.personas p where p.id = $1 and p.uid = $2) then
    delete from auth.webauthn_credentials where user_id = $2;
    delete from auth.sessions where user_id = $2;
  end if;
  update tutto.personas p set uid = $2, usuario = tutto.clave($3), codigo = null, codigo_vence = null where p.id = $1 and p.activo;
  insert into tutto.config_historial (quien, texto) select coalesce($4, $1), case when $4 is null then 'Creó su clave de acceso' else 'Le puso una clave nueva a '||p.nombre end from tutto.personas p where p.id = $1;
end $$;
revoke all on function public.srv_poner(uuid, text), public.srv_vincular(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.srv_poner(uuid, text), public.srv_vincular(text, uuid, text, text) to service_role;
