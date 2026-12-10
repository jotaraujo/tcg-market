import { ApiError } from '@/lib/api/backend'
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
	| 'CROP_FAILED'
	| 'NETWORK'
	| 'SESSION_EXPIRED'
	| 'FORBIDDEN'
	| 'STORAGE_UNAVAILABLE'
	| 'RATE_LIMITED'
	| 'SERVER_ERROR'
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

const hasText = (error: unknown, pattern: RegExp) =>
	pattern.test(error instanceof Error ? error.message : String(error))

/**
 * Traduz o erro do Storage do Supabase (`StorageApiError`: `status` HTTP + `message`) num código
 * que a UI sabe explicar. Olha o `status` primeiro e a mensagem só onde o status é ambíguo:
 * o Storage devolve 400 ou 403 para "violou a RLS", conforme a versão.
 * Sem `status` não houve resposta do servidor (rede fora, CORS, DNS): `NETWORK`.
 */
export function classifyStorageError(error: unknown): AvatarErrorCode {
	const status = (error as { status?: unknown } | null)?.status
	if (typeof status !== 'number') return 'NETWORK'

	if (status === 401) return 'SESSION_EXPIRED'
	if (status === 404 || hasText(error, /bucket not found/i))
		return 'STORAGE_UNAVAILABLE'
	if (status === 403 || hasText(error, /row-level security|unauthorized/i))
		return 'FORBIDDEN'
	if (status === 413) return 'TOO_LARGE'
	if (status === 415 || hasText(error, /mime type/i)) return 'INVALID_TYPE'
	if (status === 429) return 'RATE_LIMITED'
	if (status >= 500) return 'SERVER_ERROR'
	return 'UPLOAD_FAILED'
}

/**
 * O mesmo para a gravação no nosso backend (`PATCH /api/me`). `ApiError` traz o status HTTP;
 * qualquer outra coisa lançada pelo `fetch` (TypeError) é rede.
 */
export function classifySaveError(error: unknown): AvatarErrorCode {
	if (!(error instanceof ApiError)) return 'NETWORK'

	if (error.status === 401) return 'SESSION_EXPIRED'
	if (error.status === 429) return 'RATE_LIMITED'
	if (error.status >= 500) return 'SERVER_ERROR'
	return 'SAVE_FAILED'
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
	if (error) {
		// Para quem depura: a tela mostra só a causa traduzida; o erro cru fica no console.
		console.error('[avatar] falha no envio ao Storage:', error)
		throw new AvatarUploadError(classifyStorageError(error))
	}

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
