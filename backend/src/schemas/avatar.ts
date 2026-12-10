import { z } from 'zod'

/** Nome do arquivo dentro da pasta do dono: sem barra, sem `?`/`#`, só jpg/jpeg/png. */
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.(jpe?g|png)$/i

/**
 * Prefixo exato das fotos de UM usuário no bucket público:
 * `<supabase>/storage/v1/object/public/avatars/<userId>/`.
 * O `userId` vem do token, nunca do corpo: é isso que impede gravar a foto de outra pessoa.
 */
export function avatarUrlPrefix(supabaseUrl: string, userId: string): string {
	return `${new URL(supabaseUrl).origin}/storage/v1/object/public/avatars/${userId}/`
}

/**
 * Só aceita a URL de um arquivo na pasta do próprio usuário. Qualquer outra URL é recusada,
 * porque este valor vira o `src` de um <img> em todo o app: um endereço de terceiros
 * serviria para rastrear quem abre o perfil.
 */
export function createAvatarUrlSchema(supabaseUrl: string, userId: string) {
	const prefix = avatarUrlPrefix(supabaseUrl, userId)

	return z
		.string()
		.max(500)
		.refine((url) => url.startsWith(prefix) && FILE_NAME.test(url.slice(prefix.length)))
}
