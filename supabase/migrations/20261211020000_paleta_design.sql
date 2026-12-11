-- Paleta de cores das pessoas igual à do design aprovado.
create or replace function public.person_palette()
returns text[] language sql immutable as $$
  select array['#3B5BDB','#C2410C','#2B8A3E','#A61E78','#0B7285',
               '#5F3DC4','#C92A2A','#1971C2','#862E9C','#495057'];
$$;

-- Recolore quem já está nos projetos, na ordem de entrada.
with ordered as (
  select project_id, user_id,
         row_number() over (partition by project_id order by joined_at) as n
  from public.project_members
)
update public.project_members m
set color = (public.person_palette())[1 + ((o.n - 1) % 10)::int]
from ordered o
where o.project_id = m.project_id and o.user_id = m.user_id;

update public.profiles set color = '#3B5BDB' where color not in (select unnest(public.person_palette()));
