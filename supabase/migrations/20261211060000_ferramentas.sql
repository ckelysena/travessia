-- Ferramentas: as partes técnicas que a equipe imagina necessárias em cada projeto.
-- Mesmas regras das ideias: autoria registrada, quem não organiza sugere e
-- quem organiza aprova, edita, descarta ou exclui. Tudo vai para o histórico.

create table public.tools (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects(id) on delete cascade,
  author_id    uuid not null default auth.uid() references public.profiles(id),
  name         text not null check (char_length(name) between 1 and 120),
  category     text not null default '' check (char_length(category) <= 60),
  description  text not null default '' check (char_length(description) <= 4000),
  link         text not null default '' check (char_length(link) <= 500),
  status       public.item_status not null default 'pending',
  origin       public.item_origin not null default 'human',
  decided_by   uuid references public.profiles(id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index tools_project_idx on public.tools(project_id, created_at);

create trigger tools_guard_insert before insert on public.tools
  for each row execute function public.guard_item_insert();
create trigger tools_guard_update before update on public.tools
  for each row execute function public.guard_item_update();

alter table public.activity_log
  add column tool_id uuid references public.tools(id) on delete set null;
create index activity_log_tool_idx on public.activity_log(tool_id, created_at desc);

create or replace function public.log_tool_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_action text;
begin
  if tg_op = 'DELETE' then
    insert into public.activity_log (project_id, tool_id, actor_id, action, before)
    values (old.project_id, null, auth.uid(), 'tool_deleted', to_jsonb(old));
    return old;
  end if;
  if tg_op = 'INSERT' then
    v_action := 'created';
  elsif new.status is distinct from old.status then
    v_action := case new.status when 'approved' then 'approved' when 'discarded' then 'discarded' else 'reopened' end;
  else
    v_action := 'edited';
  end if;
  insert into public.activity_log (project_id, tool_id, actor_id, action, before, after)
  values (new.project_id, new.id, coalesce(auth.uid(), new.author_id), v_action,
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return new;
end;
$$;

create trigger tools_log after insert or update on public.tools
  for each row execute function public.log_tool_change();
create trigger tools_log_delete after delete on public.tools
  for each row execute function public.log_tool_change();

alter table public.tools enable row level security;
create policy "tools: membros leem" on public.tools
  for select to authenticated using (public.is_member(project_id) or public.is_admin());
create policy "tools: membros sugerem" on public.tools
  for insert to authenticated with check (public.is_member(project_id) or public.is_admin());
create policy "tools: quem organiza edita/aprova/descarta" on public.tools
  for update to authenticated using (public.can_moderate(project_id)) with check (public.can_moderate(project_id));
create policy "tools: quem organiza apaga" on public.tools
  for delete to authenticated using (public.can_moderate(project_id));

grant select, insert, update, delete on public.tools to authenticated;

alter publication supabase_realtime add table public.tools;
