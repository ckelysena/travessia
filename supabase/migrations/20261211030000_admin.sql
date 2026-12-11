-- Administração geral do sistema.
alter table public.profiles add column if not exists is_admin boolean not null default false;

-- Ninguém pode se promover: pelo navegador só dá para mudar nome e cor.
revoke update on public.profiles from authenticated;
grant update (display_name, color, updated_at) on public.profiles to authenticated;

-- A primeira pessoa cadastrada (quem criou o sistema) vira administradora.
update public.profiles set is_admin = true
where id = (select id from auth.users order by created_at asc limit 1);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
