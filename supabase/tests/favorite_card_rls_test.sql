-- Testes de grants e RLS de "FavoriteCard" (T21), espelhando o de "Profile" (T15).
-- Rodar: npx supabase test db (na raiz). Tudo acontece numa transação com rollback.
--
-- Atenção: o `postgres` local tem BYPASSRLS. Antes de cada consulta de teste
-- trocamos de role (`set local role`), senão a RLS seria ignorada.

begin;

select plan(17);

-- Fixtures como `postgres` (sem RLS): dois perfis; A com 2 favoritos, B com 1.
insert into public."Profile" (id, name) values
	('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Usuário A'),
	('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Usuário B');
insert into public."FavoriteCard" ("userId", "cardId") values
	('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '46986414'),
	('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '89631139'),
	('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '1');

-- No Supabase hospedado o `anon` já tem USAGE no schema `public`; no local não. Concedemos aqui
-- (dentro da transação, com rollback) para o teste exercitar o GRANT da tabela, e não ser
-- barrado antes pelo schema.
grant usage on schema public to anon;

-- anon: sem nenhum privilégio nas 4 operações. O GRANT barra antes de qualquer policy (42501).
set local role anon;

select throws_ok($$select * from public."FavoriteCard"$$, '42501', null, 'anon não lê FavoriteCard');
select throws_ok(
	$$insert into public."FavoriteCard" ("userId", "cardId") values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2')$$,
	'42501', null, 'anon não insere em FavoriteCard'
);
select throws_ok(
	$$update public."FavoriteCard" set "cardId" = '2'$$,
	'42501', null, 'anon não atualiza FavoriteCard'
);
select throws_ok($$delete from public."FavoriteCard"$$, '42501', null, 'anon não apaga FavoriteCard');

-- authenticated como o usuário A: auth.uid() lê request.jwt.claim.sub.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

select results_eq(
	$$select "cardId" from public."FavoriteCard" order by "cardId"$$,
	array['46986414', '89631139'],
	'A enxerga só os próprios favoritos'
);
select is_empty(
	$$select 1 from public."FavoriteCard" where "userId" = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$,
	'A não enxerga os favoritos de B'
);

-- Escrita direta é negada (toda escrita passa pelo Express, que valida e aplica o teto).
select throws_ok(
	$$insert into public."FavoriteCard" ("userId", "cardId") values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2')$$,
	'42501', null, 'authenticated não insere direto em FavoriteCard'
);
select throws_ok(
	$$insert into public."FavoriteCard" ("userId", "cardId") values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '2')$$,
	'42501', null, 'authenticated não insere favorito em nome de outro usuário'
);
select throws_ok(
	$$update public."FavoriteCard" set "cardId" = '2' where "userId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
	'42501', null, 'authenticated não atualiza direto FavoriteCard'
);
select throws_ok(
	$$delete from public."FavoriteCard" where "userId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
	'42501', null, 'authenticated não apaga direto FavoriteCard'
);
select throws_ok(
	$$select nextval('public."FavoriteCard_id_seq"')$$,
	'42501', null, 'authenticated não usa a sequence de FavoriteCard'
);

-- Troca para o usuário B: o isolamento vale nos dois sentidos.
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);

select results_eq(
	$$select "cardId" from public."FavoriteCard"$$,
	array['1'],
	'B enxerga só o próprio favorito'
);

-- Volta ao dono para conferir que nada foi alterado e o estado estrutural.
reset role;

select results_eq(
	-- Filtra pelos usuários da fixture: o banco local pode ter linhas do seed.
	$$select count(*)::int from public."FavoriteCard"
		where "userId" in ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$,
	array[3],
	'as 3 linhas da fixture seguem intactas depois das tentativas de escrita'
);
select results_eq(
	$$select "cardId" from public."FavoriteCard" where "userId" = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$,
	array['1'],
	'a linha de B segue intacta'
);

select ok(
	(select relrowsecurity from pg_class where oid = 'public."FavoriteCard"'::regclass),
	'RLS ligado em FavoriteCard'
);
select is(
	(select count(*)::int from pg_policies
		where schemaname = 'public' and tablename = 'FavoriteCard' and cmd = 'SELECT' and roles = '{authenticated}'),
	1,
	'há exatamente uma policy de SELECT, só para authenticated'
);
select is(
	(select count(*)::int from pg_policies
		where schemaname = 'public' and tablename = 'FavoriteCard' and cmd <> 'SELECT'),
	0,
	'nenhuma policy de escrita em FavoriteCard'
);

select * from finish();

rollback;
