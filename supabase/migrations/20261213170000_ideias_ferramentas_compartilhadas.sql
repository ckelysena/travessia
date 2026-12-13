-- Ideias e ferramentas para vários projetos (pedido de Ckely, 13 dez).
--
-- Na tela inicial a pessoa registra uma ideia ou uma ferramenta e escolhe:
-- "todos os projetos" ou alguns. O registro fica em shared_items e entra em
-- cada projeto escolhido como uma ideia/ferramenta ligada a ele (shared_id).
-- Assim cada projeto mantém as próprias regras: entra pendente, quem organiza
-- aquele projeto aprova, e a autoria é sempre de quem registrou.
-- Quando "todos os projetos" está marcado, os projetos criados depois também
-- recebem o item (gatilho em projects).
-- Ferramentas e ideias que já existem continuam como estão, no projeto delas.

create table if not exists public.shared_items (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('idea', 'tool')),
  author_id    uuid not null default auth.uid() references public.profiles(id),
  all_projects boolean not null default false,
  title        text not null check (char_length(title) between 1 and 200),
  body         text not null default '' check (char_length(body) <= 20000),
  category     text not null default '' check (char_length(category) <= 60),
  link         text not null default '' check (char_length(link) <= 500),
  created_at   timestamptz not null default now()
);

alter table public.ideas add column if not exists shared_id uuid references public.shared_items(id) on delete set null;
alter table public.tools add column if not exists shared_id uuid references public.shared_items(id) on delete set null;
create index if not exists ideas_shared_idx on public.ideas(shared_id) where shared_id is not null;
create index if not exists tools_shared_idx on public.tools(shared_id) where shared_id is not null;

alter table public.shared_items enable row level security;
drop policy if exists "shared_items: todos leem" on public.shared_items;
create policy "shared_items: todos leem" on public.shared_items
  for select to authenticated using (true);
drop policy if exists "shared_items: quem registra cria" on public.shared_items;
create policy "shared_items: quem registra cria" on public.shared_items
  for insert to authenticated with check (author_id = auth.uid());
-- Quem registrou (ou o administrador) pode desligar o "todos os projetos".
drop policy if exists "shared_items: autor ou admin muda" on public.shared_items;
create policy "shared_items: autor ou admin muda" on public.shared_items
  for update to authenticated using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid() or public.is_admin());
-- Usado só para limpar um registro que não entrou em nenhum projeto (clique duplo).
drop policy if exists "shared_items: autor apaga" on public.shared_items;
create policy "shared_items: autor apaga" on public.shared_items
  for delete to authenticated using (author_id = auth.uid() or public.is_admin());
grant select, insert, update, delete on public.shared_items to authenticated;

-- A autoria continua sendo de quem registrou. Só quando o próprio banco copia um
-- item "todos os projetos" para um projeto novo (dentro de um gatilho) é que o
-- autor vem do registro original, e não de quem criou o projeto.
create or replace function public.guard_item_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_author uuid;
begin
  if tg_table_name in ('ideas', 'tools') and new.shared_id is not null and pg_trigger_depth() > 1 then
    select author_id into v_author from public.shared_items where id = new.shared_id;
    new.author_id := coalesce(v_author, new.author_id);
  elsif auth.uid() is not null then
    new.author_id := auth.uid();
  end if;
  if tg_table_name = 'contributions' then
    select project_id into new.project_id from public.ideas where id = new.idea_id;
  end if;
  new.status := 'pending';
  new.decided_by := null;
  new.decided_at := null;
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

-- Registra uma ideia ou ferramenta em vários projetos de uma vez.
-- Roda com as permissões de quem chama: as regras de cada tabela valem igual.
-- Devolve em quantos projetos o item entrou.
create or replace function public.share_item(
  p_kind text,
  p_title text,
  p_body text default '',
  p_category text default '',
  p_link text default '',
  p_all boolean default false,
  p_projects uuid[] default '{}'
)
returns integer language plpgsql set search_path = '' as $$
declare
  v_shared uuid;
  v_project uuid;
  v_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'É preciso entrar no app.';
  end if;
  if p_kind not in ('idea', 'tool') then
    raise exception 'Tipo inválido.';
  end if;
  if not p_all and coalesce(array_length(p_projects, 1), 0) = 0 then
    raise exception 'Escolha pelo menos um projeto.';
  end if;

  insert into public.shared_items (kind, author_id, all_projects, title, body, category, link)
  values (p_kind, auth.uid(), p_all, btrim(p_title), coalesce(p_body, ''), coalesce(p_category, ''), coalesce(p_link, ''))
  returning id into v_shared;

  for v_project in
    select p.id from public.projects p
    where p.deleted_at is null and (p_all or p.id = any (p_projects))
    order by p.created_at
  loop
    begin
      if p_kind = 'idea' then
        insert into public.ideas (project_id, title, body, shared_id)
        values (v_project, btrim(p_title), coalesce(p_body, ''), v_shared);
      else
        insert into public.tools (project_id, name, category, description, link, shared_id)
        values (v_project, btrim(p_title), coalesce(p_category, ''), coalesce(p_body, ''), coalesce(p_link, ''), v_shared);
      end if;
      v_count := v_count + 1;
    exception when sqlstate 'TRV01' then
      -- Clique duplo: o item igual que acabou de entrar neste projeto já basta.
      null;
    end;
  end loop;

  if v_count = 0 then
    delete from public.shared_items where id = v_shared;
  end if;
  return v_count;
end;
$$;
grant execute on function public.share_item(text, text, text, text, text, boolean, uuid[]) to authenticated;

-- Projeto novo recebe as ideias e ferramentas marcadas como "todos os projetos".
create or replace function public.add_shared_items_to_new_project()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  s record;
begin
  for s in select * from public.shared_items where all_projects order by created_at loop
    begin
      if s.kind = 'idea' then
        insert into public.ideas (project_id, author_id, title, body, shared_id)
        values (new.id, s.author_id, s.title, s.body, s.id);
      else
        insert into public.tools (project_id, author_id, name, category, description, link, shared_id)
        values (new.id, s.author_id, s.title, s.category, s.body, s.link, s.id);
      end if;
    exception when sqlstate 'TRV01' then
      null;
    end;
  end loop;
  return new;
end;
$$;

drop trigger if exists on_project_created_add_shared on public.projects;
create trigger on_project_created_add_shared after insert on public.projects
  for each row execute function public.add_shared_items_to_new_project();
