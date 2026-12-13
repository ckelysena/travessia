-- Sem envio duplicado (pedido de Ckely, 13 dez).
-- Dois cliques seguidos em "salvar" criavam o mesmo projeto ou ideia duas vezes.
-- Este gatilho recusa um item igual ao que a mesma pessoa acabou de criar
-- (mesmo texto, mesmo lugar, no último minuto). O erro leva o código TRV01 e,
-- no "detail", o id do item que já existe, para o app abrir esse item.
-- Um lock por pessoa+texto faz os dois envios simultâneos esperarem um ao outro,
-- então o segundo sempre enxerga o primeiro.

create or replace function public.block_quick_duplicate()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_author uuid;
  v_scope  uuid;
  v_key    text;
  v_found  uuid;
  v_window constant interval := interval '60 seconds';
begin
  if tg_table_name = 'projects' then
    v_author := new.owner_id;  v_scope := null;           v_key := new.name;
  elsif tg_table_name = 'ideas' then
    v_author := new.author_id; v_scope := new.project_id; v_key := new.title;
  elsif tg_table_name = 'contributions' then
    v_author := new.author_id; v_scope := new.idea_id;    v_key := new.body;
  elsif tg_table_name = 'tools' then
    v_author := new.author_id; v_scope := new.project_id; v_key := new.name;
  elsif tg_table_name = 'tasks' then
    v_author := new.author_id; v_scope := new.project_id; v_key := new.title;
  else
    return new;
  end if;

  v_author := coalesce(v_author, auth.uid());
  if v_author is null then return new; end if;
  v_key := lower(btrim(coalesce(v_key, '')));

  perform pg_advisory_xact_lock(
    hashtextextended(tg_table_name || ':' || v_author::text || ':' || coalesce(v_scope::text, '') || ':' || v_key, 0)
  );

  if tg_table_name = 'projects' then
    select id into v_found from public.projects
      where owner_id = v_author and lower(btrim(name)) = v_key
        and deleted_at is null and created_at > now() - v_window
      order by created_at limit 1;
  elsif tg_table_name = 'ideas' then
    select id into v_found from public.ideas
      where author_id = v_author and project_id = v_scope and lower(btrim(title)) = v_key
        and created_at > now() - v_window
      order by created_at limit 1;
  elsif tg_table_name = 'contributions' then
    select id into v_found from public.contributions
      where author_id = v_author and idea_id = v_scope and lower(btrim(body)) = v_key
        and created_at > now() - v_window
      order by created_at limit 1;
  elsif tg_table_name = 'tools' then
    select id into v_found from public.tools
      where author_id = v_author and project_id = v_scope and lower(btrim(name)) = v_key
        and created_at > now() - v_window
      order by created_at limit 1;
  else
    select id into v_found from public.tasks
      where author_id = v_author and project_id = v_scope and lower(btrim(title)) = v_key
        and created_at > now() - v_window
      order by created_at limit 1;
  end if;

  if v_found is not null then
    raise exception 'envio repetido' using errcode = 'TRV01', detail = v_found::text;
  end if;
  return new;
end;
$$;

-- O nome começa com "a_" para rodar antes dos outros gatilhos de inserção.
drop trigger if exists a_no_quick_duplicate on public.projects;
create trigger a_no_quick_duplicate before insert on public.projects
  for each row execute function public.block_quick_duplicate();
drop trigger if exists a_no_quick_duplicate on public.ideas;
create trigger a_no_quick_duplicate before insert on public.ideas
  for each row execute function public.block_quick_duplicate();
drop trigger if exists a_no_quick_duplicate on public.contributions;
create trigger a_no_quick_duplicate before insert on public.contributions
  for each row execute function public.block_quick_duplicate();
drop trigger if exists a_no_quick_duplicate on public.tools;
create trigger a_no_quick_duplicate before insert on public.tools
  for each row execute function public.block_quick_duplicate();
drop trigger if exists a_no_quick_duplicate on public.tasks;
create trigger a_no_quick_duplicate before insert on public.tasks
  for each row execute function public.block_quick_duplicate();
