-- Grants e RLS das tabelas do app (D2 = B: o Prisma cria as tabelas, o SQL do Supabase cuida das permissões).
-- Roda DEPOIS de `prisma migrate deploy` (as tabelas já precisam existir): ver `npm run db:up` em backend/.
--
-- Postura: nada é exposto por padrão. Só `authenticated` recebe SELECT, só em "Profile",
-- e a policy limita cada usuário à própria linha. `anon` nunca recebe grant.
-- O produto lê tudo pelo Express (D1 = 1); este SELECT existe para a RLS ser exercitada de verdade
-- (decisão deliberada de ampliar a superfície; registrar no README, M12).

-- 1. RLS ligado explicitamente, sem depender do event trigger `ensure_rls` da plataforma.
alter table public."Profile" enable row level security;
alter table public."FavoriteCard" enable row level security;

-- 2. Fecha tudo para as roles da Data API (idempotente: tabelas do Prisma já nascem sem grant).
revoke all on table public."Profile" from anon, authenticated;
revoke all on table public."FavoriteCard" from anon, authenticated;
revoke all on sequence public."FavoriteCard_id_seq" from anon, authenticated;

-- 3. Abre o mínimo para "Profile".
-- Sem USAGE no schema, o GRANT de tabela sozinho não basta: o Postgres nega antes de a policy rodar.
-- No Supabase local o schema `public` não dá USAGE às roles da API (ACL vazia).
grant usage on schema public to authenticated;
grant select on table public."Profile" to authenticated;

-- 4. Policy: o usuário lê apenas a própria linha. `(select auth.uid())` avalia uma vez por consulta.
create policy "Profile: dono lê o próprio perfil"
	on public."Profile"
	for select
	to authenticated
	using (id = (select auth.uid()));

-- "FavoriteCard": RLS ligado e nenhum grant/policy = deny by default.
-- As policies e o GRANT (se houver) entram no T21, junto do teste de isolamento.
