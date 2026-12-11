-- =====================================================================
-- Travessia: esquema inicial
-- Regras:
--   * Autoria e histórico em cada ideia e contribuição; uma cor por pessoa.
--   * Só a organizadora (organizer) aprova, edita ou descarta.
--   * A IA nunca adiciona nada sozinha: tudo que vem da IA entra como
--     "pending" e precisa de aprovação.
--   * Chaves de API ficam criptografadas e só o servidor (service role) lê.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.member_role   as enum ('organizer', 'member');
create type public.item_status   as enum ('pending', 'approved', 'discarded');
create type public.item_origin   as enum ('human', 'ai');
create type public.contribution_kind as enum ('comment', 'suggestion');
create type public.ai_provider   as enum ('anthropic', 'openai', 'google');
create type public.chat_role     as enum ('user', 'assistant');

-- Paleta de cores das pessoas (uma por pessoa dentro do projeto)
create or replace function public.person_palette()
returns text[] language sql immutable as $$
  select array['#5B5BD6','#E5484D','#12A594','#D6409F','#0090FF',
               '#8E4EC6','#E54D2E','#30A46C','#AB4ABA','#3E63DD',
               '#F76B15','#0D74CE'];
$$;

-- ---------------------------------------------------------------------
-- Perfis (1:1 com auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  color        text not null default '#5B5BD6',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  palette text[] := public.person_palette();
begin
  insert into public.profiles (id, display_name, color)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    palette[1 + floor(random() * array_length(palette, 1))::int]
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Projetos e membros
-- ---------------------------------------------------------------------
create table public.projects (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 120),
  description  text not null default '',
  owner_id     uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  -- proposta ainda não confirmada: sugestões automáticas usam a chave da organizadora
  auto_suggestions boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       public.member_role not null default 'member',
  color      text not null,
  joined_at  timestamptz not null default now(),
  primary key (project_id, user_id)
);
create unique index project_members_one_organizer
  on public.project_members(project_id) where role = 'organizer';
create index project_members_user_idx on public.project_members(user_id);

create table public.project_invites (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  token       text not null unique default encode(gen_random_bytes(18), 'hex'),
  created_by  uuid not null default auth.uid() references public.profiles(id),
  expires_at  timestamptz not null default now() + interval '14 days',
  revoked     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Helpers (security definer para não cair em recursão de RLS)
create or replace function public.is_member(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_members
    where project_id = p_project and user_id = auth.uid()
  );
$$;

create or replace function public.is_organizer(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_members
    where project_id = p_project and user_id = auth.uid() and role = 'organizer'
  );
$$;

-- Escolhe a próxima cor livre da paleta dentro do projeto
create or replace function public.next_member_color(p_project uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select c from unnest(public.person_palette()) with ordinality as t(c, i)
      where c not in (select color from public.project_members where project_id = p_project)
      order by i limit 1),
    (public.person_palette())[1 + (select count(*) from public.project_members
                                   where project_id = p_project)::int
                                  % array_length(public.person_palette(), 1)]
  );
$$;

-- Quem cria o projeto vira a organizadora
create or replace function public.handle_new_project()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.project_members (project_id, user_id, role, color)
  values (new.id, new.owner_id, 'organizer', public.next_member_color(new.id));
  return new;
end;
$$;

create trigger on_project_created
  after insert on public.projects
  for each row execute function public.handle_new_project();

-- Aceitar convite
create or replace function public.accept_invite(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  inv public.project_invites;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into inv from public.project_invites
   where token = p_token and not revoked and expires_at > now();
  if not found then
    raise exception 'convite inválido ou expirado';
  end if;

  insert into public.project_members (project_id, user_id, role, color)
  values (inv.project_id, auth.uid(), 'member', public.next_member_color(inv.project_id))
  on conflict (project_id, user_id) do nothing;

  return inv.project_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Ideias e contribuições
-- ---------------------------------------------------------------------
create table public.ideas (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects(id) on delete cascade,
  author_id    uuid not null default auth.uid() references public.profiles(id),
  title        text not null check (char_length(title) between 1 and 200),
  body         text not null default '',
  status       public.item_status not null default 'pending',
  origin       public.item_origin not null default 'human',
  decided_by   uuid references public.profiles(id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index ideas_project_idx on public.ideas(project_id, created_at desc);

create table public.contributions (
  id           uuid primary key default gen_random_uuid(),
  idea_id      uuid not null references public.ideas(id) on delete cascade,
  project_id   uuid not null references public.projects(id) on delete cascade,
  author_id    uuid not null default auth.uid() references public.profiles(id),
  kind         public.contribution_kind not null default 'suggestion',
  body         text not null check (char_length(body) between 1 and 5000),
  status       public.item_status not null default 'pending',
  origin       public.item_origin not null default 'human',
  decided_by   uuid references public.profiles(id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index contributions_idea_idx on public.contributions(idea_id, created_at);

-- Na criação: autor = quem está logado; IA e não-organizadoras entram como pendentes.
create or replace function public.guard_item_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.author_id := auth.uid();
  end if;

  if tg_table_name = 'contributions' then
    select project_id into new.project_id from public.ideas where id = new.idea_id;
  end if;

  if new.origin = 'ai' or not public.is_organizer(new.project_id) or auth.uid() is null then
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

-- Na edição: autoria, origem e projeto não mudam; registra quem decidiu.
create or replace function public.guard_item_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.id         := old.id;
  new.project_id := old.project_id;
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

create trigger ideas_guard_insert before insert on public.ideas
  for each row execute function public.guard_item_insert();
create trigger ideas_guard_update before update on public.ideas
  for each row execute function public.guard_item_update();
create trigger contributions_guard_insert before insert on public.contributions
  for each row execute function public.guard_item_insert();
create trigger contributions_guard_update before update on public.contributions
  for each row execute function public.guard_item_update();

-- ---------------------------------------------------------------------
-- Histórico (somente leitura para os membros; escrito por gatilho)
-- ---------------------------------------------------------------------
create table public.activity_log (
  id              bigint generated always as identity primary key,
  project_id      uuid not null references public.projects(id) on delete cascade,
  idea_id         uuid references public.ideas(id) on delete cascade,
  contribution_id uuid references public.contributions(id) on delete cascade,
  actor_id        uuid references public.profiles(id),
  action          text not null,  -- created | edited | approved | discarded | reopened
  before          jsonb,
  after           jsonb,
  created_at      timestamptz not null default now()
);
create index activity_log_project_idx on public.activity_log(project_id, created_at desc);
create index activity_log_idea_idx on public.activity_log(idea_id, created_at desc);

create or replace function public.log_item_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_action text;
  v_idea uuid;
  v_contrib uuid;
begin
  if tg_op = 'INSERT' then
    v_action := 'created';
  elsif new.status is distinct from old.status then
    v_action := case new.status
                  when 'approved'  then 'approved'
                  when 'discarded' then 'discarded'
                  else 'reopened' end;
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

create trigger ideas_log after insert or update on public.ideas
  for each row execute function public.log_item_change();
create trigger contributions_log after insert or update on public.contributions
  for each row execute function public.log_item_change();

-- ---------------------------------------------------------------------
-- Chaves de API (criptografadas pela aplicação com AES-256-GCM)
-- O navegador nunca lê esta tabela: só o servidor, com a service role.
-- ---------------------------------------------------------------------
create table public.user_ai_keys (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  provider      public.ai_provider not null,
  encrypted_key text not null,
  key_hint      text not null,  -- ex.: "sk-…a1b2", para mostrar na tela
  model         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (user_id, provider)
);

-- ---------------------------------------------------------------------
-- Chat interno (privado de cada pessoa, por projeto)
-- ---------------------------------------------------------------------
create table public.chat_messages (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  role       public.chat_role not null,
  content    text not null,
  provider   public.ai_provider,
  created_at timestamptz not null default now()
);
create index chat_messages_thread_idx on public.chat_messages(project_id, user_id, created_at);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.projects         enable row level security;
alter table public.project_members  enable row level security;
alter table public.project_invites  enable row level security;
alter table public.ideas            enable row level security;
alter table public.contributions    enable row level security;
alter table public.activity_log     enable row level security;
alter table public.user_ai_keys     enable row level security;
alter table public.chat_messages    enable row level security;

-- profiles: vejo o meu e o de quem divide projeto comigo; edito só o meu
create policy "profiles: ler próprios e colegas" on public.profiles
  for select to authenticated using (
    id = auth.uid() or exists (
      select 1 from public.project_members me
      join public.project_members other on other.project_id = me.project_id
      where me.user_id = auth.uid() and other.user_id = profiles.id
    )
  );
create policy "profiles: editar o próprio" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- projects
create policy "projects: membros leem" on public.projects
  for select to authenticated using (public.is_member(id) or owner_id = auth.uid());
create policy "projects: qualquer pessoa logada cria" on public.projects
  for insert to authenticated with check (owner_id = auth.uid());
create policy "projects: organizadora edita" on public.projects
  for update to authenticated using (public.is_organizer(id)) with check (public.is_organizer(id));
create policy "projects: organizadora apaga" on public.projects
  for delete to authenticated using (public.is_organizer(id));

-- project_members: membros veem a lista; organizadora remove; a pessoa pode sair
create policy "members: membros leem" on public.project_members
  for select to authenticated using (public.is_member(project_id));
create policy "members: organizadora ou a própria pessoa remove" on public.project_members
  for delete to authenticated using (
    (public.is_organizer(project_id) and role <> 'organizer')
    or (user_id = auth.uid() and role <> 'organizer')
  );
-- (entradas novas só via gatilho de projeto e accept_invite)

-- project_invites: só a organizadora
create policy "invites: organizadora gerencia" on public.project_invites
  for all to authenticated
  using (public.is_organizer(project_id))
  with check (public.is_organizer(project_id));

-- ideas
create policy "ideas: membros leem" on public.ideas
  for select to authenticated using (public.is_member(project_id));
create policy "ideas: membros propõem" on public.ideas
  for insert to authenticated with check (public.is_member(project_id));
create policy "ideas: só a organizadora edita/aprova/descarta" on public.ideas
  for update to authenticated using (public.is_organizer(project_id))
  with check (public.is_organizer(project_id));
create policy "ideas: só a organizadora apaga" on public.ideas
  for delete to authenticated using (public.is_organizer(project_id));

-- contributions
create policy "contributions: membros leem" on public.contributions
  for select to authenticated using (public.is_member(project_id));
create policy "contributions: membros contribuem" on public.contributions
  for insert to authenticated with check (
    exists (select 1 from public.ideas i where i.id = idea_id and public.is_member(i.project_id))
  );
create policy "contributions: só a organizadora edita/aprova/descarta" on public.contributions
  for update to authenticated using (public.is_organizer(project_id))
  with check (public.is_organizer(project_id));
create policy "contributions: só a organizadora apaga" on public.contributions
  for delete to authenticated using (public.is_organizer(project_id));

-- activity_log: leitura para membros; ninguém escreve direto
create policy "activity: membros leem" on public.activity_log
  for select to authenticated using (public.is_member(project_id));

-- user_ai_keys: nenhuma policy => só a service role (servidor) acessa
revoke all on public.user_ai_keys from anon, authenticated;

-- chat_messages: cada pessoa vê e escreve só o próprio chat, em projetos dos quais participa
create policy "chat: ler o próprio" on public.chat_messages
  for select to authenticated using (user_id = auth.uid() and public.is_member(project_id));
create policy "chat: escrever o próprio" on public.chat_messages
  for insert to authenticated with check (user_id = auth.uid() and public.is_member(project_id));

-- funções expostas
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.ideas, public.contributions;
