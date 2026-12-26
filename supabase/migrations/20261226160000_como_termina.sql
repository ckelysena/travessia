-- Como uma atividade de várias pessoas termina (pedido de Ckely, 26 dez).
--
-- tasks.finish:
--   * all = cada pessoa conclui a sua parte (task_people.done_at), e a atividade
--     só fica Feita quando todas concluírem. Quem foi chamada e ainda não
--     respondeu também conta; se recusar ou sair, deixa de contar;
--   * any = basta uma pessoa concluir.
--
-- Decisão de Ckely: se ninguém disser que basta uma, a obrigação é de todas.
-- Vale também para as atividades que já existem; as que já estão Feitas continuam Feitas.
--
-- Com "all", ninguém conclui pelos outros, nem quem organiza: para destravar,
-- quem criou ou organiza tira a pessoa ou muda a regra em Editar.

alter table public.tasks
  add column finish text not null default 'all' check (finish in ('any', 'all'));
alter table public.task_people
  add column done_at timestamptz,
  add constraint task_people_done_active check (done_at is null or state = 'active');

-- Verdadeiro quando a atividade precisa de mais de uma pessoa concluindo.
create function public.needs_everyone(p_task public.tasks)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_task.finish = 'all' and (
    select count(*) > 1 from public.task_people
    where task_id = p_task.id and (state = 'active' or replaces is null));
$$;

-- Fecha a atividade se o que faltava deixou de faltar. Chamada depois de alguém
-- concluir a sua parte e depois de mudar as pessoas ou a regra.
create function public.settle_task(p_task uuid, p_part boolean default false)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_ready boolean;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if v_task.status = 'done' then
    v_ready := false;
  elsif v_task.finish = 'any' then
    v_ready := exists (select 1 from public.task_people where task_id = p_task and done_at is not null);
  else
    v_ready := exists (select 1 from public.task_people where task_id = p_task and done_at is not null)
      and not exists (select 1 from public.task_people where task_id = p_task and done_at is null
                      and (state = 'active' or replaces is null));
  end if;
  if v_ready then
    update public.tasks set status = 'done', updated_at = now() where id = p_task returning * into v_task;
    perform public.log_task(v_task, 'task_finished', jsonb_build_object('finish', v_task.finish, 'part', p_part::text));
  end if;
  -- Com "any" não existem partes.
  if v_task.finish = 'any' then
    update public.task_people set done_at = null where task_id = p_task and done_at is not null;
  end if;
  return v_ready;
end;
$$;

-- Concluir ou reabrir a minha parte.
create function public.set_task_part(p_task uuid, p_done boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_task public.tasks;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if not public.is_on_task(p_task, v_me) then raise exception 'só quem está com a atividade conclui a sua parte'; end if;
  if v_task.status = 'done' or not public.needs_everyone(v_task) then
    perform public.set_task_status(p_task, case when p_done then 'done' else 'doing' end::public.task_status);
    return;
  end if;
  update public.task_people set done_at = case when p_done then clock_timestamp() end
    where task_id = p_task and user_id = v_me and (done_at is not null) <> p_done;
  if not found then return; end if;
  if p_done and public.settle_task(p_task, true) then return; end if;
  update public.tasks set status = 'doing', updated_at = now() where id = p_task returning * into v_task;
  perform public.log_task(v_task, case when p_done then 'task_part_done' else 'task_part_undone' end);
end;
$$;

-- Mudar a situação: qualquer pessoa que está fazendo, ou quem organiza.
create or replace function public.set_task_status(p_task uuid, p_status public.task_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_task public.tasks;
  v_from public.task_status;
  v_on boolean;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  v_on := public.is_on_task(p_task, v_me);
  if not v_on and not public.can_moderate(v_task.project_id) then
    raise exception 'só quem está com a atividade ou quem organiza pode mudar';
  end if;
  if v_task.status = p_status then return; end if;
  if p_status = 'done' and public.needs_everyone(v_task) then
    if not v_on then raise exception 'nesta atividade, cada pessoa conclui a sua parte'; end if;
    perform public.set_task_part(p_task, true);
    return;
  end if;
  -- Ao reabrir, quem está nela reabre só a sua parte. Voltar para "A fazer",
  -- ou quem organiza reabrir de fora, recomeça a de todas.
  if p_status <> 'done' then
    update public.task_people set done_at = null
      where task_id = p_task and done_at is not null and (user_id = v_me or not v_on or p_status = 'todo');
  end if;
  v_from := v_task.status;
  update public.tasks set status = p_status, updated_at = now() where id = p_task returning * into v_task;
  perform public.log_task(v_task, 'task_status', jsonb_build_object('from_status', v_from, 'to_status', p_status));
end;
$$;

-- As funções abaixo são as das migrations 20261222230000 e 20261223060000 com a
-- regra a mais. Sem p_finish (telas abertas antes desta mudança), a regra fica como está.
drop function public.create_task(uuid, text, uuid, uuid, text, uuid[], date);
create function public.create_task(
  p_project uuid, p_title text, p_idea uuid default null, p_for uuid default null, p_note text default '',
  p_people uuid[] default null, p_due date default null,
  p_finish text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_task public.tasks;
  v_title text := btrim(coalesce(p_title, ''));
  v_people uuid[] := coalesce(p_people, array[coalesce(p_for, v_me)]);
  v_diff jsonb;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if v_title = '' then raise exception 'título vazio'; end if;
  if not exists (select 1 from public.projects where id = p_project) then raise exception 'projeto não existe'; end if;
  if p_idea is not null and not exists (select 1 from public.ideas where id = p_idea and project_id = p_project) then
    raise exception 'ideia de outro projeto';
  end if;
  insert into public.tasks (project_id, idea_id, title, owner_id, author_id, due_on, finish)
  values (p_project, p_idea, v_title, v_me, v_me, p_due, coalesce(p_finish, 'all'))
  returning * into v_task;
  perform public.put_on_task(v_task, v_me);
  v_diff := public.apply_task_people(v_task, v_people, p_note, true);
  select * into v_task from public.tasks where id = v_task.id;
  perform public.log_task(v_task, 'task_created', jsonb_build_object(
    'people', (select jsonb_agg(user_id order by created_at) from public.task_people where task_id = v_task.id and state = 'active')));
  if jsonb_array_length(v_diff -> 'invited') > 0 then
    perform public.log_task(v_task, 'task_invited', jsonb_build_object('people', v_diff -> 'invited', 'note', left(coalesce(p_note, ''), 1000)));
  end if;
  return v_task.id;
end;
$$;

drop function public.edit_task(uuid, text, uuid, uuid, uuid[], text, date);
create function public.edit_task(
  p_task uuid, p_title text, p_project uuid, p_idea uuid, p_people uuid[], p_note text default '',
  p_due date default '-infinity', p_finish text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_old public.tasks;
  v_task public.tasks;
  v_title text := btrim(coalesce(p_title, ''));
  v_strong boolean;
  v_due date;
  v_diff jsonb;
begin
  select * into v_old from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  v_strong := v_old.author_id = v_me or public.can_moderate(v_old.project_id);
  if not v_strong and not public.is_on_task(p_task, v_me) then
    raise exception 'só quem criou, quem está fazendo ou quem organiza pode editar';
  end if;
  v_due := case when p_due = '-infinity' then v_old.due_on else p_due end;
  if p_finish is distinct from v_old.finish and p_finish is not null and not v_strong then
    raise exception 'só quem criou ou quem organiza pode mudar como a atividade termina';
  end if;
  if v_title = '' then raise exception 'título vazio'; end if;
  if p_project <> v_old.project_id
     and not exists (select 1 from public.projects where id = p_project and deleted_at is null) then
    raise exception 'projeto não existe';
  end if;
  if p_idea is not null and not exists (select 1 from public.ideas where id = p_idea and project_id = p_project) then
    raise exception 'ideia de outro projeto';
  end if;

  update public.tasks set title = v_title, project_id = p_project, idea_id = p_idea, due_on = v_due, finish = coalesce(p_finish, finish), updated_at = now()
    where id = p_task and (title, project_id, idea_id, due_on, finish) is distinct from (v_title, p_project, p_idea, v_due, coalesce(p_finish, finish))
    returning * into v_task;
  if not found then v_task := v_old; end if;

  if v_task.project_id <> v_old.project_id then
    perform public.ensure_member(v_task.project_id, user_id) from public.task_people where task_id = p_task and state = 'active';
    perform public.log_task(v_task, 'task_project', jsonb_build_object(
      'from_project', (select name from public.projects where id = v_old.project_id),
      'to_project', (select name from public.projects where id = v_task.project_id)));
  end if;
  if v_task.title <> v_old.title then
    perform public.log_task(v_task, 'task_renamed', jsonb_build_object('from_title', v_old.title));
  end if;
  if v_task.idea_id is distinct from v_old.idea_id then
    perform public.log_task(v_task, 'task_idea', jsonb_build_object(
      'to_idea', (select title from public.ideas where id = v_task.idea_id)));
  end if;

  if v_task.due_on is distinct from v_old.due_on then
    perform public.log_task(v_task, 'task_due', jsonb_build_object('from_due', v_old.due_on, 'to_due', v_task.due_on));
  end if;

  if v_task.finish <> v_old.finish then
    perform public.log_task(v_task, 'task_finish_rule', jsonb_build_object('finish', v_task.finish));
  end if;

  v_diff := public.apply_task_people(v_task, p_people, p_note, v_strong);
  select * into v_task from public.tasks where id = p_task;
  if jsonb_array_length(v_diff -> 'added') > 0 then
    perform public.log_task(v_task, 'task_people_added', jsonb_build_object('people', v_diff -> 'added'));
  end if;
  if jsonb_array_length(v_diff -> 'invited') > 0 then
    perform public.log_task(v_task, 'task_invited', jsonb_build_object('people', v_diff -> 'invited', 'note', left(coalesce(p_note, ''), 1000)));
  end if;
  if jsonb_array_length(v_diff -> 'removed') > 0 then
    perform public.log_task(v_task, 'task_people_removed', jsonb_build_object('people', v_diff -> 'removed'));
  end if;
  perform public.settle_task(p_task);
end;
$$;

create or replace function public.request_task_handoff(p_task uuid, p_to uuid, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_note text := left(coalesce(p_note, ''), 1000);
  v_task public.tasks;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if not public.is_on_task(p_task, v_me) then raise exception 'só quem está com a atividade pode passar'; end if;
  if exists (select 1 from public.task_people where task_id = p_task and user_id = v_me and done_at is not null) then
    raise exception 'você já concluiu a sua parte';
  end if;
  if p_to is null or public.is_on_task(p_task, p_to) then raise exception 'escolha outra pessoa'; end if;
  if not exists (select 1 from public.profiles where id = p_to) then raise exception 'pessoa não existe'; end if;
  delete from public.task_people where task_id = p_task and state = 'invited' and replaces = v_me and user_id <> p_to;
  insert into public.task_people (task_id, user_id, state, invited_by, replaces, note)
    values (p_task, p_to, 'invited', v_me, v_me, v_note)
  on conflict (task_id, user_id) do update
    set invited_by = v_me, replaces = v_me, note = v_note, created_at = clock_timestamp();
  perform public.log_task(v_task, 'task_handoff_requested', jsonb_build_object('to', p_to, 'note', v_note));
end;
$$;

create or replace function public.cancel_task_handoff(p_task uuid, p_person uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_task public.tasks;
  v_strong boolean;
  v_user uuid;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then return; end if;
  v_strong := v_task.author_id = v_me or public.can_moderate(v_task.project_id);
  for v_user in
    delete from public.task_people
      where task_id = p_task and state = 'invited'
        and (p_person is null or user_id = p_person)
        and (invited_by = v_me or replaces = v_me or (v_strong and p_person is not null))
      returning user_id
  loop
    perform public.log_task(v_task, 'task_handoff_canceled', jsonb_build_object('to', v_user));
  end loop;
  perform public.settle_task(p_task);
end;
$$;

create or replace function public.answer_task_handoff(p_task uuid, p_accept boolean, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_task public.tasks;
  v_invite public.task_people;
  v_extra jsonb;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  select * into v_invite from public.task_people where task_id = p_task and user_id = v_me and state = 'invited';
  if not found then raise exception 'este pedido não é para você'; end if;
  v_extra := jsonb_build_object('from', coalesce(v_invite.replaces, v_invite.invited_by), 'joins', (v_invite.replaces is null)::text);
  if p_accept then
    perform public.put_on_task(v_task, v_me);
    if v_invite.replaces is not null then
      delete from public.task_people where task_id = p_task and user_id = v_invite.replaces and state = 'active';
    end if;
    select * into v_task from public.tasks where id = p_task;
    perform public.log_task(v_task, 'task_handoff_accepted', v_extra);
  else
    delete from public.task_people where task_id = p_task and user_id = v_me;
    perform public.log_task(v_task, 'task_handoff_refused', v_extra || jsonb_build_object('note', left(coalesce(p_note, ''), 1000)));
  end if;
  perform public.settle_task(p_task);
end;
$$;

create or replace function public.reassign_task(p_task uuid, p_to uuid, p_from uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_from uuid;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if not public.can_moderate(v_task.project_id) then raise exception 'só quem organiza pode redistribuir'; end if;
  v_from := coalesce(p_from, v_task.owner_id);
  if p_to is null or p_to = v_from then return; end if;
  if not public.is_on_task(p_task, v_from) then raise exception 'essa pessoa não está na atividade'; end if;
  if not exists (select 1 from public.profiles where id = p_to) then raise exception 'pessoa não existe'; end if;
  delete from public.task_people where task_id = p_task and state = 'invited' and replaces = v_from and user_id <> p_to;
  perform public.put_on_task(v_task, p_to);
  delete from public.task_people where task_id = p_task and user_id = v_from;
  select * into v_task from public.tasks where id = p_task;
  perform public.log_task(v_task, 'task_reassigned', jsonb_build_object('from', v_from, 'to', p_to));
  perform public.settle_task(p_task);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_task(uuid, text, uuid, uuid, text, uuid[], date, text)',
    'edit_task(uuid, text, uuid, uuid, uuid[], text, date, text)',
    'set_task_part(uuid, boolean)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['needs_everyone(public.tasks)', 'settle_task(uuid, boolean)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
