-- Zona de admin: Brian ve todos los usuarios y puede desactivarlos o borrarlos.
-- Funciones con permisos de dueño que primero comprueban que quien llama es admin.

update public.perfiles set es_admin = true where usuario = 'brian';

create or replace function public.soy_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select es_admin from public.perfiles where id = (select auth.uid())), false);
$$;

create or replace function public.admin_usuarios()
returns table (id uuid, usuario text, creado timestamptz, ultimo_ingreso timestamptz, activo boolean, es_admin boolean, cargas bigint, ultima_carga date)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.soy_admin() then raise exception 'Solo para admin' using errcode = '42501'; end if;
  return query
    select u.id, coalesce(p.usuario, split_part(u.email, '@', 1)), u.created_at, u.last_sign_in_at,
           (u.banned_until is null or u.banned_until < now()), coalesce(p.es_admin, false),
           (select count(*) from public.registros r where r.usuario_id = u.id),
           (select max(r.fecha) from public.registros r where r.usuario_id = u.id)
    from auth.users u left join public.perfiles p on p.id = u.id
    order by u.created_at;
end;
$$;

-- Desactivar: no puede volver a entrar y se cierran sus sesiones (la abierta deja de andar en menos de 1 hora).
create or replace function public.admin_activar(objetivo uuid, activar boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.soy_admin() then raise exception 'Solo para admin' using errcode = '42501'; end if;
  if objetivo = (select auth.uid()) then raise exception 'No podés desactivarte a vos mismo'; end if;
  update auth.users set banned_until = case when activar then null else '2999-12-31'::timestamptz end where id = objetivo;
  if not activar then delete from auth.sessions where user_id = objetivo; end if;
end;
$$;

-- Borrar: la cuenta y todos sus datos (registros, días, rutinas propias, otros deportes) por cascada.
create or replace function public.admin_borrar(objetivo uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.soy_admin() then raise exception 'Solo para admin' using errcode = '42501'; end if;
  if objetivo = (select auth.uid()) then raise exception 'No podés borrar tu propia cuenta'; end if;
  delete from auth.users where id = objetivo;
end;
$$;

revoke execute on function public.soy_admin(), public.admin_usuarios(), public.admin_activar(uuid, boolean), public.admin_borrar(uuid) from public, anon;
grant execute on function public.soy_admin(), public.admin_usuarios(), public.admin_activar(uuid, boolean), public.admin_borrar(uuid) to authenticated;
