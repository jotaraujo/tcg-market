-- Bucket de fotos de perfil + policies de Storage (D2 = B: permissões por SQL, não pelo painel).
--
-- Fluxo (ver o desenho da foto de perfil): o navegador envia o arquivo direto ao Storage com o JWT do
-- usuário; a `service_role` nunca entra (restrição do projeto). Quem garante "só na minha pasta" é a RLS abaixo.
--
-- Convenção do caminho: `<auth.uid()>/<arquivo>`. A primeira pasta é o dono.
-- Nomes únicos por envio (nunca upsert): por isso não existe policy de UPDATE, e a foto antiga
-- é apagada depois (policy de DELETE).

-- 1. Bucket público: a URL vai direto num <img>, sem URL assinada. Só avatares ficam aqui.
-- Os limites (8 MiB; jpeg/png) valem também no servidor: o Storage recusa o resto, mesmo que o front falhe.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 8388608, array['image/jpeg', 'image/png'])
on conflict (id) do update
	set public = excluded.public,
		file_size_limit = excluded.file_size_limit,
		allowed_mime_types = excluded.allowed_mime_types;

-- 2. Policies em storage.objects (o RLS já vem ligado pela plataforma).
-- `(select auth.uid())` avalia uma vez por consulta, como nas policies de "Profile".
-- Sem policy para `anon`: visitante não envia nem apaga. A leitura pública pela URL
-- não passa pela RLS (bucket público), então não há policy de SELECT aberta a todos.

create policy "avatars: dono envia na própria pasta"
	on storage.objects
	for insert
	to authenticated
	with check (
		bucket_id = 'avatars'
		and (storage.foldername(name))[1] = (select auth.uid())::text
	);

-- O dono precisa listar a própria pasta para achar a foto antiga e apagá-la.
create policy "avatars: dono lista a própria pasta"
	on storage.objects
	for select
	to authenticated
	using (
		bucket_id = 'avatars'
		and (storage.foldername(name))[1] = (select auth.uid())::text
	);

create policy "avatars: dono apaga na própria pasta"
	on storage.objects
	for delete
	to authenticated
	using (
		bucket_id = 'avatars'
		and (storage.foldername(name))[1] = (select auth.uid())::text
	);
