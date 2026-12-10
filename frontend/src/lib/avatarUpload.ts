import { supabase } from '@/lib/supabase'

/** Mesmo bucket e mesmos limites da migration `avatars_bucket_storage_rls` (o servidor também recusa). */
const BUCKET = 'avatars'
export const AVATAR_MAX_BYTES = 8 * 1024 * 1024

// Extensão pelo tipo MIME, não pelo nome do arquivo: o backend só aceita `.jpg`, `.jpeg` e `.png`.
const EXTENSION_BY_TYPE: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
}

/** Códigos que a UI traduz em mensagem; nunca texto cru do servidor. */
export type AvatarErrorCode =
	| 'INVALID_TYPE'
	| 'TOO_LARGE'
	| 'UPLOAD_FAILED'
	| 'SAVE_FAILED'

export class AvatarUploadError extends Error {
	readonly code: AvatarErrorCode

	constructor(code: AvatarErrorCode) {
		super(code)
		this.name = 'AvatarUploadError'
		this.code = code
	}
}

/** Confere tipo e tamanho antes de gastar um envio. `null` = arquivo aceito. */
export function validateAvatarFile(file: File): AvatarErrorCode | null {
	if (!(file.type in EXTENSION_BY_TYPE)) return 'INVALID_TYPE'
	if (file.size > AVATAR_MAX_BYTES) return 'TOO_LARGE'
	return null
}

/**
 * Envia a foto para `<userId>/<timestamp>.<ext>`. Nome novo a cada envio (nunca `upsert`):
 * a URL muda, então o navegador não mostra a foto antiga em cache, e a policy do bucket
 * não precisa de UPDATE.
 */
export async function uploadAvatarFile(
	userId: string,
	file: File,
): Promise<{ name: string; url: string }> {
	const name = `${Date.now()}.${EXTENSION_BY_TYPE[file.type]}`
	const path = `${userId}/${name}`

	const { error } = await supabase.storage
		.from(BUCKET)
		.upload(path, file, { contentType: file.type, upsert: false })
	if (error) throw new AvatarUploadError('UPLOAD_FAILED')

	const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
	return { name, url: data.publicUrl }
}

/**
 * Apaga as fotos da pasta do usuário, exceto `keep`. É faxina: se falhar, sobra um arquivo
 * órfão no bucket, mas a foto nova já está salva e visível. Por isso nunca lança.
 */
export async function removeOtherAvatars(
	userId: string,
	keep: string,
): Promise<void> {
	try {
		const bucket = supabase.storage.from(BUCKET)
		const { data, error } = await bucket.list(userId)
		if (error || !data) return

		const stale = data
			.filter((file) => file.name !== keep)
			.map((file) => `${userId}/${file.name}`)
		if (stale.length > 0) await bucket.remove(stale)
	} catch {
		// faxina é opcional (ver acima)
	}
}

/** Desfaz um envio cujo `PATCH` falhou. Best-effort, como a faxina. */
export async function removeAvatarFile(
	userId: string,
	name: string,
): Promise<void> {
	try {
		await supabase.storage.from(BUCKET).remove([`${userId}/${name}`])
	} catch {
		// idem
	}
}
