-- Testes de grants e RLS de "Profile" e FavoriteCard (T15).
-- Rodar: npx supabase test db (na raiz). Tudo acontece numa transação com rollback.
--
-- Atenção: o `postgres` local tem BYPASSRLS. Antes de cada consulta de teste
-- trocamos de role (`set local role`), senão a RLS seria ignorada.

begin;

select plan(13);

-- Fixtures como `postgres` (sem RLS): dois perfis e um favorito do usuário A.
insert into public."Profile" (id, name) values
	('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Usuário A'),
	('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Usuário B');
insert into public."FavoriteCard" ("userId", "cardId") values
	('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '46986414');

-- anon: sem nenhum privilégio. O GRANT barra antes de qualquer policy (42501).
set local role anon;

select throws_ok($$select * from public."Profile"$$, '42501', null, 'anon não lê Profile');
select throws_ok(
	$$insert into public."Profile" (id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc')$$,
	'42501', null, 'anon não insere em Profile'
);

-- authenticated como o usuário A: auth.uid() lê request.jwt.claim.sub.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

select results_eq(
	$$select id from public."Profile"$$,
	array['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid],
	'A enxerga só o próprio perfil'
);
select is_empty(
	$$select 1 from public."Profile" where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$,
	'A não enxerga o perfil de B'
);
select throws_ok(
	$$insert into public."Profile" (id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc')$$,
	'42501', null, 'authenticated não insere direto em Profile'
);
select throws_ok(
	$$update public."Profile" set name = 'hack' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
	'42501', null, 'authenticated não atualiza direto o próprio Profile'
);
select throws_ok(
	$$delete from public."Profile" where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
	'42501', null, 'authenticated não apaga direto o próprio Profile'
);
select results_eq(
	$$select name from public."Profile"$$,
	array['Usuário A'],
	'a linha de A segue intacta depois das tentativas de escrita'
);

-- FavoriteCard: deny by default até o T21 (nenhum grant, RLS ligado).
select throws_ok(
	$$select * from public."FavoriteCard"$$,
	'42501', null, 'authenticated não lê FavoriteCard (sem grant até o T21)'
);
select throws_ok(
	$$insert into public."FavoriteCard" ("userId", "cardId") values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '1')$$,
	'42501', null, 'authenticated não insere em FavoriteCard'
);

set local role anon;
select throws_ok(
	$$select * from public."FavoriteCard"$$,
	'42501', null, 'anon não lê FavoriteCard'
);

-- Volta ao dono para conferir o estado estrutural.
reset role;

select ok(
	(select relrowsecurity from pg_class where oid = 'public."Profile"'::regclass),
	'RLS ligado em Profile'
);
select ok(
	(select relrowsecurity from pg_class where oid = 'public."FavoriteCard"'::regclass),
	'RLS ligado em FavoriteCard'
);

select * from finish();

rollback;
