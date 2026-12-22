-- Anexos (pedido de Ckely, 22 dez).
--
-- Na tela inicial a pessoa sobe arquivos e escolhe "todos os projetos" ou alguns,
-- como já faz com ideias e ferramentas. O arquivo é guardado UMA vez só
-- (attachments + bucket "anexos") e cada projeto recebe uma ligação para ele
-- (project_attachments), para não gastar o espaço em dobro.
-- Entra pendente em cada projeto; quem organiza (ou o administrador) aprova ou exclui.
-- Quem enviou pode excluir enquanto ainda está pendente.
-- Quando sai do último projeto, o arquivo é apagado e o espaço volta.
-- As tabelas só mudam pelas funções abaixo; o app apenas lê direto.

-- Bucket privado: só abre com link temporário. Limite de 20 MB por arquivo.
insert into storage.buckets (id, name, public, file_size_limit)
values ('anexos', 'anexos', false, 20971520)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit;

create table if not exists public.attachments (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id),
  storage_path text not null unique,
  file_name    text not null check (char_length(file_name) between 1 and 255),
  mime         text not null default '',
  size_bytes   bigint not null,
  description  text not null default '' check (char_length(description) <= 1000),
  all_projects boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists attachments_author_idx on public.attachments(author_id);

create table if not exists public.project_attachments (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  attachment_id uuid not null references public.attachments(id) on delete cascade,
  status        public.item_status not null default 'pending',
  decided_by    uuid references public.profiles(id),
  decided_at    timestamptz,
  created_at    timestamptz not null default now(),
  unique (project_id, attachment_id)
);
create index if not exists project_attachments_attachment_idx on public.project_attachments(attachment_id);

alter table public.attachments enable row level security;
alter table public.project_attachments enable row level security;
drop policy if exists "attachments: todos leem" on public.attachments;
create policy "attachments: todos leem" on public.attachments for select to authenticated using (true);
drop policy if exists "project_attachments: todos leem" on public.project_attachments;
create policy "project_attachments: todos leem" on public.project_attachments for select to authenticated using (true);
revoke all on public.attachments, public.project_attachments from anon, authenticated;
grant select on public.attachments, public.project_attachments to authenticated;

-- Arquivos: cada pessoa sobe na própria pasta (o id dela) e todo mundo logado lê.
drop policy if exists "anexos: sobe na propria pasta" on storage.objects;
create policy "anexos: sobe na propria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "anexos: todos leem" on storage.objects;
create policy "anexos: todos leem" on storage.objects
  for select to authenticated using (bucket_id = 'anexos');
-- Só para limpar um envio que não chegou a ser registrado.
drop policy if exists "anexos: limpa envio incompleto" on storage.objects;
create policy "anexos: limpa envio incompleto" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'anexos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.attachments a where a.storage_path = objects.name)
  );

-- Espaço já ocupado, em bytes.
create or replace function public.attachments_usage()
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'anexos';
$$;

-- Registra arquivos que já subiram. p_files: [{"path": "...", "name": "..."}].
-- Tamanho e tipo vêm do próprio arquivo guardado, não do navegador.
-- Devolve em quantos projetos eles entraram.
create or replace function public.share_attachments(
  p_files jsonb,
  p_description text default '',
  p_all boolean default false,
  p_projects uuid[] default '{}'
)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_targets uuid[];
  v_file jsonb;
  v_meta jsonb;
  v_id uuid;
begin
  if v_uid is null then raise exception 'É preciso entrar no app.'; end if;
  if jsonb_typeof(p_files) is distinct from 'array' or jsonb_array_length(p_files) not between 1 and 10 then
    raise exception 'Envie de 1 a 10 arquivos por vez.';
  end if;
  select array_agg(id) into v_targets from public.projects
    where deleted_at is null and (p_all or id = any (p_projects));
  if v_targets is null then raise exception 'Escolha pelo menos um projeto.'; end if;
  if public.attachments_usage() > 1073741824 then raise exception 'O espaço de anexos acabou.'; end if;

  for v_file in select value from jsonb_array_elements(p_files) loop
    select metadata into v_meta from storage.objects
      where bucket_id = 'anexos' and name = v_file->>'path'
        and (storage.foldername(name))[1] = v_uid::text;
    if not found then raise exception 'Arquivo não encontrado.'; end if;

    insert into public.attachments (author_id, storage_path, file_name, mime, size_bytes, description, all_projects)
    values (v_uid, v_file->>'path', left(btrim(v_file->>'name'), 255), coalesce(v_meta->>'mimetype', ''),
            coalesce((v_meta->>'size')::bigint, 0), left(btrim(coalesce(p_description, '')), 1000), p_all)
    returning id into v_id;

    insert into public.project_attachments (project_id, attachment_id)
      select unnest(v_targets), v_id;
    insert into public.activity_log (project_id, actor_id, action, after)
      select unnest(v_targets), v_uid, 'attachment_added', jsonb_build_object('name', left(v_file->>'name', 255));
  end loop;
  return array_length(v_targets, 1);
end;
$$;

create or replace function public.approve_attachment(p_link uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_link public.project_attachments;
begin
  select * into v_link from public.project_attachments where id = p_link for update;
  if v_link.id is null or not public.can_moderate(v_link.project_id) then
    raise exception 'Só quem organiza o projeto ou o administrador pode aprovar anexos.';
  end if;
  if v_link.status = 'approved' then return; end if;
  update public.project_attachments
    set status = 'approved', decided_by = auth.uid(), decided_at = now() where id = p_link;
  insert into public.activity_log (project_id, actor_id, action, after)
    select v_link.project_id, auth.uid(), 'attachment_approved', jsonb_build_object('name', file_name)
    from public.attachments where id = v_link.attachment_id;
end;
$$;

-- Tira o anexo de um projeto. Se era o último, apaga o registro e devolve o
-- caminho do arquivo, para o servidor apagar o arquivo em si. Senão, devolve null.
create or replace function public.remove_attachment(p_link uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_link public.project_attachments;
  v_file public.attachments;
begin
  select * into v_link from public.project_attachments where id = p_link;
  -- Trava o arquivo: duas exclusões ao mesmo tempo não podem achar que a outra ligação ainda existe.
  select * into v_file from public.attachments where id = v_link.attachment_id for update;
  select * into v_link from public.project_attachments where id = p_link;
  if v_link.id is null or not (
    public.can_moderate(v_link.project_id)
    or (v_file.author_id = auth.uid() and v_link.status = 'pending')
  ) then
    raise exception 'Só quem organiza o projeto ou o administrador pode excluir este anexo.';
  end if;
  delete from public.project_attachments where id = p_link;
  insert into public.activity_log (project_id, actor_id, action, before)
    values (v_link.project_id, auth.uid(), 'attachment_deleted', jsonb_build_object('name', v_file.file_name));
  if exists (select 1 from public.project_attachments where attachment_id = v_file.id) then return null; end if;
  delete from public.attachments where id = v_file.id;
  return v_file.storage_path;
end;
$$;

-- Projeto novo recebe os anexos marcados como "todos os projetos".
create or replace function public.add_shared_attachments_to_new_project()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.project_attachments (project_id, attachment_id)
    select new.id, a.id from public.attachments a where a.all_projects
    on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists on_project_created_add_attachments on public.projects;
create trigger on_project_created_add_attachments after insert on public.projects
  for each row execute function public.add_shared_attachments_to_new_project();

revoke execute on function public.attachments_usage() from public, anon;
revoke execute on function public.share_attachments(jsonb, text, boolean, uuid[]) from public, anon;
revoke execute on function public.approve_attachment(uuid) from public, anon;
revoke execute on function public.remove_attachment(uuid) from public, anon;
revoke execute on function public.add_shared_attachments_to_new_project() from public, anon, authenticated;
grant execute on function public.attachments_usage() to authenticated;
grant execute on function public.share_attachments(jsonb, text, boolean, uuid[]) to authenticated;
grant execute on function public.approve_attachment(uuid) to authenticated;
grant execute on function public.remove_attachment(uuid) to authenticated;
