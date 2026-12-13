-- Editar e excluir projetos, com Lixeira (pedido de Ckely, 13 dez).
--
-- Excluir um projeto não apaga nada: ele ganha deleted_at e some das listas,
-- mas as ideias, contribuições, ferramentas, atividades e o histórico ficam
-- guardados. Na Lixeira dá para restaurar e tudo volta como estava.
--
-- Quem pode editar, excluir e restaurar: quem organiza o projeto ou o
-- administrador (can_moderate). Tudo fica no histórico (activity_log).
-- Apagar de vez fica só com o administrador, e só para projeto já na Lixeira
-- (o app não tem botão para isso).

alter table public.projects
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references public.profiles(id) on delete set null;

create index if not exists projects_deleted_idx on public.projects(deleted_at) where deleted_at is not null;

-- Editar: organizadora ou administrador.
drop policy if exists "projects: organizadora edita" on public.projects;
create policy "projects: organizadora edita" on public.projects
  for update to authenticated
  using (public.can_moderate(id))
  with check (public.can_moderate(id));

-- Apagar de vez: só o administrador, e só o que já está na Lixeira.
drop policy if exists "projects: organizadora apaga" on public.projects;
create policy "projects: admin apaga da lixeira" on public.projects
  for delete to authenticated
  using (public.is_admin() and deleted_at is not null);

-- Registra edição, exclusão e restauração; marca quem excluiu.
create or replace function public.guard_project_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  -- Ninguém troca o dono nem a data de criação por aqui.
  new.owner_id := old.owner_id;
  new.created_at := old.created_at;

  if old.deleted_at is null and new.deleted_at is not null then
    new.deleted_at := now();
    new.deleted_by := auth.uid();
    insert into public.activity_log (project_id, actor_id, action, before)
    values (old.id, auth.uid(), 'project_deleted',
            jsonb_build_object('name', old.name, 'description', old.description));
  elsif old.deleted_at is not null and new.deleted_at is null then
    new.deleted_by := null;
    insert into public.activity_log (project_id, actor_id, action, before, after)
    values (old.id, auth.uid(), 'project_restored',
            jsonb_build_object('deleted_at', old.deleted_at, 'deleted_by', old.deleted_by),
            jsonb_build_object('name', new.name));
  else
    new.deleted_by := old.deleted_by;
  end if;

  if new.name is distinct from old.name or new.description is distinct from old.description then
    insert into public.activity_log (project_id, actor_id, action, before, after)
    values (old.id, auth.uid(), 'project_edited',
            jsonb_build_object('name', old.name, 'description', old.description),
            jsonb_build_object('name', new.name, 'description', new.description));
  end if;
  return new;
end;
$$;

drop trigger if exists projects_guard_update on public.projects;
create trigger projects_guard_update
  before update on public.projects
  for each row execute function public.guard_project_update();

-- Projeto na Lixeira não recebe gente nova nem atividades novas.
create or replace function public.join_project(p_project uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if not exists (select 1 from public.projects where id = p_project and deleted_at is null) then
    return;
  end if;
  insert into public.project_members (project_id, user_id, role, color)
  values (p_project, auth.uid(), 'member', public.next_member_color(p_project))
  on conflict (project_id, user_id) do nothing;
end;
$$;

create or replace function public.guard_task_project()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.projects where id = new.project_id and deleted_at is not null) then
    raise exception 'projeto está na lixeira';
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_guard_project on public.tasks;
create trigger tasks_guard_project
  before insert on public.tasks
  for each row execute function public.guard_task_project();
