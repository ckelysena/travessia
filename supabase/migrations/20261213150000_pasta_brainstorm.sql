-- Pasta "Brainstorm" acima dos projetos (pedido da organizadora, trazido por Ckely, 13 dez).
--
-- Cria um nível acima de projeto: a pasta. A tela inicial mostra as pastas e,
-- dentro de cada uma, os projetos. Cada projeto continua igual: ideias,
-- contribuições, ferramentas, aprovação, IA, atividades e histórico.
--
-- Esta migration NÃO apaga nem move nenhuma ideia. Ela só cria a pasta
-- Brainstorm e anota em cada projeto que ele fica dentro dela.
-- Pode rodar mais de uma vez sem duplicar nada.

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.folders enable row level security;

-- Todo mundo logado vê as pastas (como os projetos). Só o administrador cria ou muda.
drop policy if exists "folders: todos leem" on public.folders;
create policy "folders: todos leem" on public.folders
  for select to authenticated using (true);
drop policy if exists "folders: admin cria" on public.folders;
create policy "folders: admin cria" on public.folders
  for insert to authenticated with check (public.is_admin());
drop policy if exists "folders: admin edita" on public.folders;
create policy "folders: admin edita" on public.folders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Cada projeto pode ficar dentro de uma pasta. Se a pasta sumir, o projeto
-- continua existindo (só fica fora de pasta).
alter table public.projects
  add column if not exists folder_id uuid references public.folders(id) on delete set null;
create index if not exists projects_folder_idx on public.projects(folder_id);

-- A pasta Brainstorm e todos os projetos dentro dela (inclusive os da Lixeira,
-- para que voltem para o lugar certo se forem restaurados).
insert into public.folders (name, created_by)
select 'Brainstorm', null
where not exists (select 1 from public.folders where lower(name) = 'brainstorm');

update public.projects
set folder_id = (select id from public.folders where lower(name) = 'brainstorm' order by created_at limit 1)
where folder_id is null;

-- Projeto novo sem pasta escolhida entra na primeira pasta (a Brainstorm).
create or replace function public.default_project_folder()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.folder_id is null then
    select id into new.folder_id from public.folders order by created_at limit 1;
  end if;
  return new;
end;
$$;

drop trigger if exists b_default_folder on public.projects;
create trigger b_default_folder before insert on public.projects
  for each row execute function public.default_project_folder();
