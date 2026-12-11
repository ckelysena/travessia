-- Um projeto pode ter mais de uma pessoa organizando.
-- Quem cria o projeto escolhe quem organiza (o app faz a troca logo depois de criar).
drop index if exists public.project_members_one_organizer;
