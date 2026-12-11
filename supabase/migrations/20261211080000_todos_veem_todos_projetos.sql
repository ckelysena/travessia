-- Decisão de Ckely (11 dez): todo mundo que tem conta vê todos os projetos.
-- Quem abre um projeto de que ainda não participa entra nele como colaborador,
-- para poder registrar ideias e contribuir (tudo continua pendente até aprovação).

-- 1) Leitura aberta para qualquer pessoa logada.
drop policy if exists "projects: membros leem" on public.projects;
create policy "projects: membros leem" on public.projects
  for select to authenticated using (true);

drop policy if exists "members: membros leem" on public.project_members;
create policy "members: membros leem" on public.project_members
  for select to authenticated using (true);

drop policy if exists "ideas: membros leem" on public.ideas;
create policy "ideas: membros leem" on public.ideas
  for select to authenticated using (true);

drop policy if exists "contributions: membros leem" on public.contributions;
create policy "contributions: membros leem" on public.contributions
  for select to authenticated using (true);

drop policy if exists "tools: membros leem" on public.tools;
create policy "tools: membros leem" on public.tools
  for select to authenticated using (true);

drop policy if exists "activity: membros leem" on public.activity_log;
create policy "activity: membros leem" on public.activity_log
  for select to authenticated using (true);

drop policy if exists "profiles: ler próprios e colegas" on public.profiles;
create policy "profiles: ler próprios e colegas" on public.profiles
  for select to authenticated using (true);

-- 2) Entrar num projeto como colaborador.
create or replace function public.join_project(p_project uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if not exists (select 1 from public.projects where id = p_project) then
    return;
  end if;
  insert into public.project_members (project_id, user_id, role, color)
  values (p_project, auth.uid(), 'member', public.next_member_color(p_project))
  on conflict (project_id, user_id) do nothing;
end;
$$;

revoke execute on function public.join_project(uuid) from public, anon;
grant execute on function public.join_project(uuid) to authenticated;
