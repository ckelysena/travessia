-- Atividades (pedido de Ckely, 11 dez): quem faz o quê, em todos os projetos.
-- Fica no menu principal do app. Cada atividade pertence a um projeto, pode
-- estar ligada a uma ideia e tem uma dona (owner) e uma situação.
--
-- Regras (decididas por Ckely):
--   * Passar uma atividade é um pedido: só quem recebe aceita ou recusa.
--     Até aceitar, a atividade continua com quem passou. Quem organiza não
--     precisa aprovar a passagem.
--   * Pode passar para qualquer pessoa do app. Se ela ainda não participa do
--     projeto, entra como colaboradora ao aceitar.
--   * Cada pessoa muda a situação só das próprias atividades. Quem organiza o
--     projeto (ou o administrador) muda qualquer uma daquele projeto e pode
--     redistribuir direto.
--   * Tudo vai para o histórico (activity_log.task_id).
--
-- Toda escrita passa pelas funções abaixo; o navegador só lê a tabela.

create type public.task_status as enum ('todo', 'doing', 'done');

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  idea_id       uuid references public.ideas(id) on delete set null,
  title         text not null check (char_length(title) between 1 and 200),
  status        public.task_status not null default 'todo',
  owner_id      uuid not null references public.profiles(id),
  author_id     uuid not null references public.profiles(id),
  handoff_to    uuid references public.profiles(id),
  handoff_note  text not null default '' check (char_length(handoff_note) <= 1000),
  handoff_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (handoff_to is null or handoff_to <> owner_id)
);
create index tasks_owner_idx on public.tasks(owner_id, created_at);
create index tasks_project_idx on public.tasks(project_id, created_at);
create index tasks_handoff_idx on public.tasks(handoff_to) where handoff_to is not null;

alter table public.activity_log
  add column task_id uuid references public.tasks(id) on delete set null;
create index activity_log_task_idx on public.activity_log(task_id, created_at desc);

alter table public.tasks enable row level security;
create policy "tasks: todos leem" on public.tasks
  for select to authenticated using (true);
revoke all on public.tasks from anon, authenticated;
grant select on public.tasks to authenticated;

alter publication supabase_realtime add table public.tasks;

-- Histórico de uma atividade.
create or replace function public.log_task(p_task public.tasks, p_action text, p_extra jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activity_log (project_id, task_id, actor_id, action, after)
  values (p_task.project_id, p_task.id, auth.uid(), p_action,
          jsonb_build_object('title', p_task.title, 'status', p_task.status, 'owner_id', p_task.owner_id) || p_extra);
end;
$$;

-- Garante que a pessoa participa do projeto (entra como colaboradora).
create or replace function public.ensure_member(p_project uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.project_members (project_id, user_id, role, color)
  values (p_project, p_user, 'member', public.next_member_color(p_project))
  on conflict (project_id, user_id) do nothing;
end;
$$;

-- Criar. Quem cria fica com a atividade. Se escolher outra pessoa:
-- quem organiza (ou admin) entrega direto; os demais mandam um pedido.
create or replace function public.create_task(
  p_project uuid, p_title text, p_idea uuid default null, p_for uuid default null, p_note text default ''
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_task public.tasks;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if v_title = '' then raise exception 'título vazio'; end if;
  if not exists (select 1 from public.projects where id = p_project) then raise exception 'projeto não existe'; end if;
  if p_idea is not null and not exists (select 1 from public.ideas where id = p_idea and project_id = p_project) then
    raise exception 'ideia de outro projeto';
  end if;
  perform public.ensure_member(p_project, v_me);

  insert into public.tasks (project_id, idea_id, title, owner_id, author_id)
  values (p_project, p_idea, v_title, v_me, v_me)
  returning * into v_task;
  perform public.log_task(v_task, 'task_created');

  if p_for is not null and p_for <> v_me then
    if not exists (select 1 from public.profiles where id = p_for) then raise exception 'pessoa não existe'; end if;
    if public.can_moderate(p_project) then
      perform public.ensure_member(p_project, p_for);
      update public.tasks set owner_id = p_for, updated_at = now() where id = v_task.id returning * into v_task;
      perform public.log_task(v_task, 'task_reassigned', jsonb_build_object('from', v_me, 'to', p_for));
    else
      update public.tasks
        set handoff_to = p_for, handoff_note = left(coalesce(p_note, ''), 1000), handoff_at = now(), updated_at = now()
        where id = v_task.id returning * into v_task;
      perform public.log_task(v_task, 'task_handoff_requested', jsonb_build_object('to', p_for, 'note', v_task.handoff_note));
    end if;
  end if;
  return v_task.id;
end;
$$;

-- Mudar a situação (A fazer, Fazendo, Feita).
create or replace function public.set_task_status(p_task uuid, p_status public.task_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_from public.task_status;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if v_task.owner_id <> auth.uid() and not public.can_moderate(v_task.project_id) then
    raise exception 'só quem está com a atividade ou quem organiza pode mudar';
  end if;
  if v_task.status = p_status then return; end if;
  v_from := v_task.status;
  update public.tasks set status = p_status, updated_at = now() where id = p_task returning * into v_task;
  perform public.log_task(v_task, 'task_status', jsonb_build_object('from_status', v_from, 'to_status', p_status));
end;
$$;

-- Pedir para passar a atividade para alguém.
create or replace function public.request_task_handoff(p_task uuid, p_to uuid, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if v_task.owner_id <> auth.uid() then raise exception 'só quem está com a atividade pode passar'; end if;
  if p_to is null or p_to = v_task.owner_id then raise exception 'escolha outra pessoa'; end if;
  if not exists (select 1 from public.profiles where id = p_to) then raise exception 'pessoa não existe'; end if;
  update public.tasks
    set handoff_to = p_to, handoff_note = left(coalesce(p_note, ''), 1000), handoff_at = now(), updated_at = now()
    where id = p_task returning * into v_task;
  perform public.log_task(v_task, 'task_handoff_requested', jsonb_build_object('to', p_to, 'note', v_task.handoff_note));
end;
$$;

-- Desfazer um pedido que ainda não foi respondido.
create or replace function public.cancel_task_handoff(p_task uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_to uuid;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found or v_task.handoff_to is null then return; end if;
  if v_task.owner_id <> auth.uid() and not public.can_moderate(v_task.project_id) then
    raise exception 'só quem pediu pode desfazer';
  end if;
  v_to := v_task.handoff_to;
  update public.tasks set handoff_to = null, handoff_note = '', handoff_at = null, updated_at = now()
    where id = p_task returning * into v_task;
  perform public.log_task(v_task, 'task_handoff_canceled', jsonb_build_object('to', v_to));
end;
$$;

-- Quem recebe aceita ou recusa.
create or replace function public.answer_task_handoff(p_task uuid, p_accept boolean, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_from uuid;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if v_task.handoff_to is distinct from auth.uid() then raise exception 'este pedido não é para você'; end if;
  v_from := v_task.owner_id;
  if p_accept then
    perform public.ensure_member(v_task.project_id, auth.uid());
    update public.tasks set owner_id = auth.uid(), handoff_to = null, handoff_note = '', handoff_at = null, updated_at = now()
      where id = p_task returning * into v_task;
    perform public.log_task(v_task, 'task_handoff_accepted', jsonb_build_object('from', v_from));
  else
    update public.tasks set handoff_to = null, handoff_note = '', handoff_at = null, updated_at = now()
      where id = p_task returning * into v_task;
    perform public.log_task(v_task, 'task_handoff_refused',
      jsonb_build_object('from', v_from, 'note', left(coalesce(p_note, ''), 1000)));
  end if;
end;
$$;

-- Quem organiza (ou admin) redistribui direto, sem pedido.
create or replace function public.reassign_task(p_task uuid, p_to uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_from uuid;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if not public.can_moderate(v_task.project_id) then raise exception 'só quem organiza pode redistribuir'; end if;
  if p_to is null or p_to = v_task.owner_id then return; end if;
  if not exists (select 1 from public.profiles where id = p_to) then raise exception 'pessoa não existe'; end if;
  v_from := v_task.owner_id;
  perform public.ensure_member(v_task.project_id, p_to);
  update public.tasks set owner_id = p_to, handoff_to = null, handoff_note = '', handoff_at = null, updated_at = now()
    where id = p_task returning * into v_task;
  perform public.log_task(v_task, 'task_reassigned', jsonb_build_object('from', v_from, 'to', p_to));
end;
$$;

-- Excluir: quem criou, quem está com ela, ou quem organiza.
create or replace function public.delete_task(p_task uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then return; end if;
  if auth.uid() not in (v_task.owner_id, v_task.author_id) and not public.can_moderate(v_task.project_id) then
    raise exception 'sem permissão para excluir';
  end if;
  perform public.log_task(v_task, 'task_deleted');
  delete from public.tasks where id = p_task;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_task(uuid, text, uuid, uuid, text)',
    'set_task_status(uuid, public.task_status)',
    'request_task_handoff(uuid, uuid, text)',
    'cancel_task_handoff(uuid)',
    'answer_task_handoff(uuid, boolean, text)',
    'reassign_task(uuid, uuid)',
    'delete_task(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'revoke execute on function public.log_task(public.tasks, text, jsonb) from public, anon, authenticated';
  execute 'revoke execute on function public.ensure_member(uuid, uuid) from public, anon, authenticated';
end;
$$;
