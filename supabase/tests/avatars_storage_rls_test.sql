-- Testes do bucket `avatars` e das policies de Storage.
-- Rodar: npx supabase test db (na raiz). Tudo numa transação com rollback.
--
-- O `postgres` local tem BYPASSRLS: antes de cada consulta de teste trocamos de role.

begin;

select plan(10);

-- Estrutura do bucket (como `postgres`).
select is(
	(select file_size_limit from storage.buckets where id = 'avatars'),
	8388608::bigint,
	'bucket avatars limita a 8 MiB'
);
select is(
	(select allowed_mime_types from storage.buckets where id = 'avatars'),
	array['image/jpeg', 'image/png'],
	'bucket avatars só aceita jpeg e png'
);
select ok(
	(select public from storage.buckets where id = 'avatars'),
	'bucket avatars é público (leitura pela URL)'
);

-- Fixture: a foto de B, criada sem RLS.
insert into storage.objects (bucket_id, name) values
	('avatars', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/foto-de-b.png');

-- anon não envia.
set local role anon;
select throws_ok(
	$$insert into storage.objects (bucket_id, name)
		values ('avatars', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/x.png')$$,
	'42501', null, 'anon não envia para avatars'
);

-- authenticated como A.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

select lives_ok(
	$$insert into storage.objects (bucket_id, name)
		values ('avatars', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/foto-de-a.png')$$,
	'A envia para a própria pasta'
);
select throws_ok(
	$$insert into storage.objects (bucket_id, name)
		values ('avatars', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/invasao.png')$$,
	'42501', null, 'A não envia para a pasta de B'
);
select throws_ok(
	$$insert into storage.objects (bucket_id, name)
		values ('avatars', 'solta.png')$$,
	'42501', null, 'A não envia na raiz do bucket (sem pasta de dono)'
);
select throws_ok(
	$$insert into storage.objects (bucket_id, name)
		values ('outro-bucket', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/x.png')$$,
	'42501', null, 'A não envia para outro bucket (a policy só vale para avatars; barra antes da FK)'
);
select results_eq(
	$$select name from storage.objects where bucket_id = 'avatars'$$,
	array['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/foto-de-a.png'],
	'A lista só a própria pasta (a foto de B não aparece)'
);

-- Sem policy de UPDATE: renomear/sobrescrever a própria foto não altera nenhuma linha.
update storage.objects set name = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/renomeada.png'
	where bucket_id = 'avatars' and name = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/foto-de-a.png';
select results_eq(
	$$select name from storage.objects where bucket_id = 'avatars'$$,
	array['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/foto-de-a.png'],
	'A não consegue renomear a própria foto (sem policy de UPDATE)'
);

select * from finish();

rollback;
