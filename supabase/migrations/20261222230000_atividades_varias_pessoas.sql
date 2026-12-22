-- Atividades com várias pessoas e edição (pedido de Ckely, 22 dez).
--
-- Uma atividade continua sendo uma só, com uma situação só, mas agora pode ter
-- uma, várias ou todas as pessoas. Quem está nela fica em task_people:
--   * active  = está fazendo (a atividade aparece na coluna da pessoa);
--   * invited = foi chamada e ainda não respondeu. "replaces" diz quem sai da
--     atividade se ela aceitar (é o caso de "Passar"); vazio = entra junto.
--
-- As regras de antes seguem valendo: quem organiza o projeto (ou o
-- administrador) coloca pessoas direto; os demais mandam pedido, e só quem
-- recebe aceita ou recusa. A atividade nunca fica sem ninguém.
--
-- tasks.owner_id continua existindo e é mantido por gatilho: é a primeira
-- pessoa ativa. As colunas handoff_* de tasks deixam de ser usadas.

create table public.task_people (
  task_id    uuid not null references public.tasks(id) on delete cascade,
  user_id    uuid not null references public.profiles(id),
  state      text not null check (state in ('active', 'invited')),
  invited_by uuid references public.profiles(id),
  replaces   uuid references public.profiles(id),
  note       text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default clock_timestamp(),
  primary key (task_id, user_id),
  check (state = 'invited' or (invited_by is null and replaces is null and note = '')),
  check (replaces is null or replaces <> user_id)
);
create index task_people_user_idx on public.task_people(user_id, state);

alter table public.task_people enable row level security;
create policy "task_people: todos leem" on public.task_people
  for select to authenticated using (true);
revoke all on public.task_people from anon, authenticated;
grant select on public.task_people to authenticated;

-- O que já existe: a dona vira pessoa ativa, e o pedido em aberto vira convite.
insert into public.task_people (task_id, user_id, state, created_at)
  select id, owner_id, 'active', created_at from public.tasks;
insert into public.task_people (task_id, user_id, state, invited_by, replaces, note, created_at)
  select id, handoff_to, 'invited', owner_id, owner_id, handoff_note, coalesce(handoff_at, updated_at)
  from public.tasks where handoff_to is not null;
update public.tasks set handoff_to = null, handoff_note = '', handoff_at = null where handoff_to is not null;

-- Mantém tasks.owner_id e limpa "replaces" de quem já saiu.
create or replace function public.sync_task_people()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_task uuid := coalesce(new.task_id, old.task_id);
  v_first uuid;
begin
  if tg_op = 'DELETE' then
    update public.task_people set replaces = null where task_id = v_task and replaces = old.user_id;
  end if;
  select user_id into v_first from public.task_people
    where task_id = v_task and state = 'active' order by created_at, user_id limit 1;
  update public.tasks set owner_id = v_first, updated_at = now()
    where id = v_task and v_first is not null and owner_id <> v_first;
  return null;
end;
$$;
create trigger task_people_sync after insert or update of state or delete on public.task_people
  for each row execute function public.sync_task_people();

create or replace function public.is_on_task(p_task uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.task_people where task_id = p_task and user_id = p_user and state = 'active');
$$;

-- Coloca alguém como ativa (e no projeto, se ainda não participa).
create or replace function public.put_on_task(p_task public.tasks, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.ensure_member(p_task.project_id, p_user);
  insert into public.task_people (task_id, user_id, state) values (p_task.id, p_user, 'active')
  on conflict (task_id, user_id) do update
    set state = 'active', invited_by = null, replaces = null, note = '', created_at = clock_timestamp()
    where task_people.state = 'invited';
end;
$$;

-- Deixa a atividade com as pessoas escolhidas. Usada ao criar e ao editar.
-- Devolve o que mudou, para o histórico.
create or replace function public.apply_task_people(p_task public.tasks, p_people uuid[], p_note text, p_can_remove boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_direct boolean := public.can_moderate(p_task.project_id);
  v_want uuid[];
  v_new uuid[];
  v_added uuid[] := '{}';
  v_invited uuid[] := '{}';
  v_removed uuid[] := '{}';
  v_leaving uuid[];
  v_keep uuid;
  v_user uuid;
begin
  select array_agg(distinct u) into v_want from unnest(p_people) u where u is not null;
  if v_want is null then raise exception 'escolha pelo menos uma pessoa'; end if;
  if exists (select 1 from unnest(v_want) u where not exists (select 1 from public.profiles where id = u)) then
    raise exception 'pessoa não existe';
  end if;

  -- Quem ainda não está: entra direto (se eu posso) ou recebe um pedido.
  -- Marcar a si mesma sempre vale na hora.
  select coalesce(array_agg(u), '{}') into v_new from unnest(v_want) u
    where not exists (select 1 from public.task_people where task_id = p_task.id and user_id = u);
  foreach v_user in array v_new loop
    if v_direct or v_user = v_me then
      perform public.put_on_task(p_task, v_user);
      v_added := v_added || v_user;
    else
      insert into public.task_people (task_id, user_id, state, invited_by, note)
        values (p_task.id, v_user, 'invited', v_me, left(coalesce(p_note, ''), 1000));
      v_invited := v_invited || v_user;
    end if;
  end loop;

  -- Pedidos em aberto de quem foi desmarcada.
  if exists (select 1 from public.task_people where task_id = p_task.id and state = 'invited'
             and user_id <> all (v_want) and invited_by is distinct from v_me and user_id <> v_me) and not p_can_remove then
    raise exception 'só quem criou ou quem organiza pode tirar outras pessoas';
  end if;
  with gone as (
    delete from public.task_people where task_id = p_task.id and state = 'invited' and user_id <> all (v_want)
    returning user_id
  ) select coalesce(array_agg(user_id), '{}') into v_removed from gone;

  -- Quem estava de saída e foi marcada de novo fica.
  update public.task_people set replaces = null where task_id = p_task.id and replaces = any (v_want);

  -- Quem foi desmarcada sai, menos quem já espera um aceite para sair.
  select coalesce(array_agg(a.user_id order by a.created_at, a.user_id), '{}') into v_leaving
    from public.task_people a
    where a.task_id = p_task.id and a.state = 'active' and a.user_id <> all (v_want)
      and not exists (select 1 from public.task_people i where i.task_id = p_task.id and i.replaces = a.user_id);
  if not p_can_remove and exists (select 1 from unnest(v_leaving) u where u <> v_me) then
    raise exception 'só quem criou ou quem organiza pode tirar outras pessoas';
  end if;
  -- Se só sobrariam pedidos, uma pessoa segura a atividade até o primeiro aceite.
  if cardinality(v_leaving) > 0 and not exists (
    select 1 from public.task_people where task_id = p_task.id and state = 'active' and user_id <> all (v_leaving)
  ) then
    v_keep := case when v_me = any (v_leaving) then v_me else v_leaving[1] end;
    v_leaving := array_remove(v_leaving, v_keep);
    update public.task_people set replaces = v_keep where task_id = p_task.id and state = 'invited';
  end if;
  delete from public.task_people where task_id = p_task.id and user_id = any (v_leaving);
  v_removed := v_removed || v_leaving;

  return jsonb_build_object('added', to_jsonb(v_added), 'invited', to_jsonb(v_invited), 'removed', to_jsonb(v_removed));
end;
$$;

-- Criar. p_for continua aceito para telas abertas antes desta mudança.
drop function public.create_task(uuid, text, uuid, uuid, text);
create function public.create_task(
  p_project uuid, p_title text, p_idea uuid default null, p_for uuid default null, p_note text default '',
  p_people uuid[] default null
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
  insert into public.tasks (project_id, idea_id, title, owner_id, author_id)
  values (p_project, p_idea, v_title, v_me, v_me)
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

-- Editar o que precisa ser feito, o projeto, a ideia e as pessoas.
-- Pode: quem criou, quem está fazendo, quem organiza o projeto e o administrador.
-- Tirar outras pessoas: só quem criou ou quem organiza.
create function public.edit_task(
  p_task uuid, p_title text, p_project uuid, p_idea uuid, p_people uuid[], p_note text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_old public.tasks;
  v_task public.tasks;
  v_title text := btrim(coalesce(p_title, ''));
  v_strong boolean;
  v_diff jsonb;
begin
  select * into v_old from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  v_strong := v_old.author_id = v_me or public.can_moderate(v_old.project_id);
  if not v_strong and not public.is_on_task(p_task, v_me) then
    raise exception 'só quem criou, quem está fazendo ou quem organiza pode editar';
  end if;
  if v_title = '' then raise exception 'título vazio'; end if;
  if p_project <> v_old.project_id
     and not exists (select 1 from public.projects where id = p_project and deleted_at is null) then
    raise exception 'projeto não existe';
  end if;
  if p_idea is not null and not exists (select 1 from public.ideas where id = p_idea and project_id = p_project) then
    raise exception 'ideia de outro projeto';
  end if;

  update public.tasks set title = v_title, project_id = p_project, idea_id = p_idea, updated_at = now()
    where id = p_task and (title, project_id, idea_id) is distinct from (v_title, p_project, p_idea)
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

-- Mudar a situação: qualquer pessoa que está fazendo, ou quem organiza.
create or replace function public.set_task_status(p_task uuid, p_status public.task_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_from public.task_status;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'atividade não existe'; end if;
  if not public.is_on_task(p_task, auth.uid()) and not public.can_moderate(v_task.project_id) then
    raise exception 'só quem está com a atividade ou quem organiza pode mudar';
  end if;
  if v_task.status = p_status then return; end if;
  v_from := v_task.status;
  update public.tasks set status = p_status, updated_at = now() where id = p_task returning * into v_task;
  perform public.log_task(v_task, 'task_status', jsonb_build_object('from_status', v_from, 'to_status', p_status));
end;
$$;

-- Passar a minha parte para alguém. Quem mais estiver na atividade continua.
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

-- Desfazer um pedido ainda sem resposta. Sem p_person, desfaz os que eu fiz.
drop function public.cancel_task_handoff(uuid);
create function public.cancel_task_handoff(p_task uuid, p_person uuid default null)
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
end;
$$;

-- Quem recebe aceita ou recusa.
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
end;
$$;

-- Quem organiza (ou admin) troca uma pessoa por outra direto, sem pedido.
drop function public.reassign_task(uuid, uuid);
create function public.reassign_task(p_task uuid, p_to uuid, p_from uuid default null)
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
  if v_task.author_id <> auth.uid() and not public.is_on_task(p_task, auth.uid()) and not public.can_moderate(v_task.project_id) then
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
    'create_task(uuid, text, uuid, uuid, text, uuid[])',
    'edit_task(uuid, text, uuid, uuid, uuid[], text)',
    'cancel_task_handoff(uuid, uuid)',
    'reassign_task(uuid, uuid, uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array[
    'sync_task_people()',
    'is_on_task(uuid, uuid)',
    'put_on_task(public.tasks, uuid)',
    'apply_task_people(public.tasks, uuid[], text, boolean)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
