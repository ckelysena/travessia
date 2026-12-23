-- Previsão de entrega nas atividades (pedido de Ckely, 23 dez).
--
-- Uma data opcional por atividade. Quem pode editar a atividade pode mudar a
-- data, e cada mudança vai para o histórico (task_due).

alter table public.tasks add column due_on date check (isfinite(due_on));

-- As funções abaixo são as da migration 20261222230000 com a data a mais.
drop function public.create_task(uuid, text, uuid, uuid, text, uuid[]);
create function public.create_task(
  p_project uuid, p_title text, p_idea uuid default null, p_for uuid default null, p_note text default '',
  p_people uuid[] default null, p_due date default null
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
  insert into public.tasks (project_id, idea_id, title, owner_id, author_id, due_on)
  values (p_project, p_idea, v_title, v_me, v_me, p_due)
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

-- p_due: uma data, ou null para tirar a previsão. Sem p_due (telas abertas
-- antes desta mudança), a previsão que já existe fica como está.
drop function public.edit_task(uuid, text, uuid, uuid, uuid[], text);
create function public.edit_task(
  p_task uuid, p_title text, p_project uuid, p_idea uuid, p_people uuid[], p_note text default '',
  p_due date default '-infinity'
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
  if v_title = '' then raise exception 'título vazio'; end if;
  if p_project <> v_old.project_id
     and not exists (select 1 from public.projects where id = p_project and deleted_at is null) then
    raise exception 'projeto não existe';
  end if;
  if p_idea is not null and not exists (select 1 from public.ideas where id = p_idea and project_id = p_project) then
    raise exception 'ideia de outro projeto';
  end if;

  update public.tasks set title = v_title, project_id = p_project, idea_id = p_idea, due_on = v_due, updated_at = now()
    where id = p_task and (title, project_id, idea_id, due_on) is distinct from (v_title, p_project, p_idea, v_due)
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
end;
$$;

revoke execute on function public.create_task(uuid, text, uuid, uuid, text, uuid[], date) from public, anon;
grant execute on function public.create_task(uuid, text, uuid, uuid, text, uuid[], date) to authenticated;
revoke execute on function public.edit_task(uuid, text, uuid, uuid, uuid[], text, date) from public, anon;
grant execute on function public.edit_task(uuid, text, uuid, uuid, uuid[], text, date) to authenticated;

notify pgrst, 'reload schema';
