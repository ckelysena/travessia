-- Decisão de Ckely (11 dez): todo usuário tem acesso a todos os projetos,
-- sem ninguém precisar escolher. Quem organiza continua organizando; o resto
-- entra como colaborador.

-- 1) Pessoa nova entra em todos os projetos que já existem.
create or replace function public.add_user_to_all_projects()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  p record;
begin
  for p in select id from public.projects loop
    insert into public.project_members (project_id, user_id, role, color)
    values (p.id, new.id, 'member', public.next_member_color(p.id))
    on conflict (project_id, user_id) do nothing;
  end loop;
  return new;
end;
$$;

drop trigger if exists on_profile_created_join_all on public.profiles;
create trigger on_profile_created_join_all
  after insert on public.profiles
  for each row execute function public.add_user_to_all_projects();

-- 2) Projeto novo recebe todo mundo como colaborador.
--    (Roda depois de on_project_created, que coloca quem criou como organizador.)
create or replace function public.add_everyone_to_project()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  u record;
begin
  for u in select id from public.profiles order by created_at loop
    insert into public.project_members (project_id, user_id, role, color)
    values (new.id, u.id, 'member', public.next_member_color(new.id))
    on conflict (project_id, user_id) do nothing;
  end loop;
  return new;
end;
$$;

drop trigger if exists on_project_created_add_everyone on public.projects;
create trigger on_project_created_add_everyone
  after insert on public.projects
  for each row execute function public.add_everyone_to_project();

-- 3) Coloca quem já tem conta em todos os projetos que já existem.
do $$
declare
  p record;
  u record;
begin
  for p in select id from public.projects loop
    for u in select id from public.profiles order by created_at loop
      insert into public.project_members (project_id, user_id, role, color)
      values (p.id, u.id, 'member', public.next_member_color(p.id))
      on conflict (project_id, user_id) do nothing;
    end loop;
  end loop;
end;
$$;
