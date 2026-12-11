-- Excluir e mover ideias, sempre com registro no histórico.
-- O administrador geral tem os mesmos poderes da organizadora em qualquer projeto.

-- 1) O histórico sobrevive à exclusão do que ele descreve.
alter table public.activity_log drop constraint if exists activity_log_idea_id_fkey;
alter table public.activity_log drop constraint if exists activity_log_contribution_id_fkey;
alter table public.activity_log
  add constraint activity_log_idea_id_fkey foreign key (idea_id) references public.ideas(id) on delete set null,
  add constraint activity_log_contribution_id_fkey foreign key (contribution_id) references public.contributions(id) on delete set null;

-- 2) Pode moderar: organizadora do projeto ou administrador.
create or replace function public.can_moderate(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_organizer(p_project) or public.is_admin();
$$;

-- 3) Políticas: administrador vê e modera tudo.
drop policy if exists "projects: membros leem" on public.projects;
create policy "projects: membros leem" on public.projects
  for select to authenticated using (public.is_member(id) or owner_id = auth.uid() or public.is_admin());

drop policy if exists "members: membros leem" on public.project_members;
create policy "members: membros leem" on public.project_members
  for select to authenticated using (public.is_member(project_id) or public.is_admin());

drop policy if exists "ideas: membros leem" on public.ideas;
create policy "ideas: membros leem" on public.ideas
  for select to authenticated using (public.is_member(project_id) or public.is_admin());
drop policy if exists "ideas: só a organizadora edita/aprova/descarta" on public.ideas;
create policy "ideas: só a organizadora edita/aprova/descarta" on public.ideas
  for update to authenticated using (public.can_moderate(project_id)) with check (public.can_moderate(project_id));
drop policy if exists "ideas: só a organizadora apaga" on public.ideas;
create policy "ideas: só a organizadora apaga" on public.ideas
  for delete to authenticated using (public.can_moderate(project_id));

drop policy if exists "contributions: membros leem" on public.contributions;
create policy "contributions: membros leem" on public.contributions
  for select to authenticated using (public.is_member(project_id) or public.is_admin());
drop policy if exists "contributions: só a organizadora edita/aprova/descarta" on public.contributions;
create policy "contributions: só a organizadora edita/aprova/descarta" on public.contributions
  for update to authenticated using (public.can_moderate(project_id)) with check (public.can_moderate(project_id));
drop policy if exists "contributions: só a organizadora apaga" on public.contributions;
create policy "contributions: só a organizadora apaga" on public.contributions
  for delete to authenticated using (public.can_moderate(project_id));

drop policy if exists "activity: membros leem" on public.activity_log;
create policy "activity: membros leem" on public.activity_log
  for select to authenticated using (public.is_member(project_id) or public.is_admin());

drop policy if exists "profiles: ler próprios e colegas" on public.profiles;
create policy "profiles: ler próprios e colegas" on public.profiles
  for select to authenticated using (
    id = auth.uid() or public.is_admin() or exists (
      select 1 from public.project_members me
      join public.project_members other on other.project_id = me.project_id
      where me.user_id = auth.uid() and other.user_id = profiles.id
    )
  );

-- Quem organiza também aprova ideias propostas por ela mesma direto.
create or replace function public.guard_item_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.author_id := auth.uid();
  end if;
  if tg_table_name = 'contributions' then
    select project_id into new.project_id from public.ideas where id = new.idea_id;
  end if;
  if new.origin = 'ai' or auth.uid() is null or not public.can_moderate(new.project_id) then
    new.status := 'pending';
  else
    new.status := 'approved';
  end if;
  new.decided_by := case when new.status = 'approved' then auth.uid() end;
  new.decided_at := case when new.status = 'approved' then now() end;
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

-- 4) A edição comum não muda o projeto; só a função move_idea muda.
create or replace function public.guard_item_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.id := old.id;
  if coalesce(current_setting('travessia.moving', true), '') <> 'on' then
    new.project_id := old.project_id;
  end if;
  new.author_id  := old.author_id;
  new.origin     := old.origin;
  new.created_at := old.created_at;
  if tg_table_name = 'contributions' then
    new.idea_id := old.idea_id;
  end if;
  if new.status is distinct from old.status then
    new.decided_by := auth.uid();
    new.decided_at := now();
  else
    new.decided_by := old.decided_by;
    new.decided_at := old.decided_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- 5) Registro: criação, edição, decisão, mudança de projeto e exclusão.
create or replace function public.log_item_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_action text;
  v_idea uuid;
  v_contrib uuid;
  v_row record;
begin
  if tg_op = 'DELETE' then
    v_row := old;
    if tg_table_name = 'contributions' then
      -- Apagada junto com a ideia: a exclusão da ideia já fica registrada.
      if not exists (select 1 from public.ideas where id = old.idea_id) then
        return old;
      end if;
      insert into public.activity_log (project_id, idea_id, contribution_id, actor_id, action, before)
      values (old.project_id, old.idea_id, null, auth.uid(), 'deleted', to_jsonb(old));
    else
      insert into public.activity_log (project_id, idea_id, actor_id, action, before)
      values (old.project_id, null, auth.uid(), 'deleted', to_jsonb(old));
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and new.project_id is distinct from old.project_id then
    if tg_table_name = 'contributions' then
      return new; -- acompanha a ideia; o registro fica na ideia
    end if;
    v_action := 'moved';
  elsif tg_op = 'INSERT' then
    v_action := 'created';
  elsif new.status is distinct from old.status then
    v_action := case new.status when 'approved' then 'approved' when 'discarded' then 'discarded' else 'reopened' end;
  else
    v_action := 'edited';
  end if;

  if tg_table_name = 'ideas' then
    v_idea := new.id;
  else
    v_idea := new.idea_id;
    v_contrib := new.id;
  end if;

  insert into public.activity_log (project_id, idea_id, contribution_id, actor_id, action, before, after)
  values (new.project_id, v_idea, v_contrib, coalesce(auth.uid(), new.author_id), v_action,
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return new;
end;
$$;

drop trigger if exists ideas_log on public.ideas;
create trigger ideas_log after insert or update on public.ideas
  for each row execute function public.log_item_change();
create trigger ideas_log_delete after delete on public.ideas
  for each row execute function public.log_item_change();
drop trigger if exists contributions_log on public.contributions;
create trigger contributions_log after insert or update on public.contributions
  for each row execute function public.log_item_change();
create trigger contributions_log_delete after delete on public.contributions
  for each row execute function public.log_item_change();

-- 6) Mover ideia (com contribuições e histórico) para outro projeto.
create or replace function public.move_idea(p_idea uuid, p_target uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_source uuid;
begin
  select project_id into v_source from public.ideas where id = p_idea;
  if v_source is null then raise exception 'ideia não encontrada'; end if;
  if v_source = p_target then return; end if;
  if not (public.is_admin() or (public.is_organizer(v_source) and public.is_organizer(p_target))) then
    raise exception 'só o administrador, ou quem organiza os dois projetos, pode mover ideias';
  end if;

  perform set_config('travessia.moving', 'on', true);
  update public.ideas set project_id = p_target where id = p_idea;
  update public.contributions set project_id = p_target where idea_id = p_idea;
  update public.activity_log set project_id = p_target where idea_id = p_idea and action <> 'moved';
  perform set_config('travessia.moving', 'off', true);

  -- Deixa também um aviso no projeto de origem.
  insert into public.activity_log (project_id, idea_id, actor_id, action, before, after)
  select v_source, null, auth.uid(), 'moved_out', to_jsonb(i), jsonb_build_object('project_id', p_target)
  from public.ideas i where i.id = p_idea;
end;
$$;
revoke execute on function public.move_idea(uuid, uuid) from public, anon;
grant execute on function public.move_idea(uuid, uuid) to authenticated;
