-- Pasta TRAVESSIA (pedido de Ckely, 13 dez) e mudança de pasta com histórico.
--
-- Cria a segunda pasta, TRAVESSIA, igual à Brainstorm (começa vazia).
-- Quem organiza um projeto, ou o administrador, pode mudar o projeto de pasta
-- em "Editar projeto"; a mudança fica em "Exclusões e mudanças".
-- O administrador cria pastas novas pela tela inicial.
-- Nada é apagado e nenhuma ideia muda de projeto. Pode rodar mais de uma vez.
-- Precisa da migration 20261213150000_pasta_brainstorm.sql rodada antes.

insert into public.folders (name, created_by)
select 'TRAVESSIA', null
where not exists (select 1 from public.folders where lower(name) = 'travessia');

-- Registra no histórico quando um projeto muda de pasta.
create or replace function public.log_project_folder_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.folder_id is distinct from old.folder_id then
    insert into public.activity_log (project_id, actor_id, action, before, after)
    values (
      new.id, auth.uid(), 'project_folder',
      jsonb_build_object('name', old.name, 'folder', (select name from public.folders where id = old.folder_id)),
      jsonb_build_object('name', new.name, 'folder', (select name from public.folders where id = new.folder_id))
    );
  end if;
  return new;
end;
$$;

drop trigger if exists projects_log_folder on public.projects;
create trigger projects_log_folder
  after update of folder_id on public.projects
  for each row execute function public.log_project_folder_change();
