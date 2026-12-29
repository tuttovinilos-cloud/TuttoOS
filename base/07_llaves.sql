-- Quien crea una clave nueva con un código (olvidó la suya o perdió el equipo) empieza de cero:
-- se cierran sus sesiones abiertas y dejan de servir los Face ID o huellas que tenía.
create or replace function public.srv_vincular(persona text, cuenta uuid, usuario text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from tutto.personas p where p.id = $1 and p.uid = $2) then
    delete from auth.webauthn_credentials where user_id = $2;
    delete from auth.sessions where user_id = $2;
  end if;
  update tutto.personas p set uid = $2, usuario = tutto.clave($3), codigo = null, codigo_vence = null where p.id = $1 and p.activo;
  insert into tutto.config_historial (quien, texto) values ($1, 'Creó su clave de acceso');
end $$;
revoke all on function public.srv_vincular(text, uuid, text) from public, anon, authenticated;
grant execute on function public.srv_vincular(text, uuid, text) to service_role;
