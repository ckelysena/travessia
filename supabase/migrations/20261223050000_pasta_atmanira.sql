-- O app passou a se chamar ATMANIRA (pedido de Ckely, 23 dez).
-- A pasta TRAVESSIA muda só de nome: os projetos continuam dentro dela.
-- Pode rodar mais de uma vez.

update public.folders set name = 'ATMANIRA' where lower(name) = 'travessia';
