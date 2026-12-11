-- 1) Novos serviços de IA gratuitos.
alter type public.ai_provider add value if not exists 'groq';
alter type public.ai_provider add value if not exists 'openrouter';

-- 2) Tudo entra pendente, inclusive o que a própria organizadora registra.
--    Só entra na lista do projeto depois de uma aprovação explícita.
create or replace function public.guard_item_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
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
