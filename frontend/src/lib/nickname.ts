import { ApiError } from '@/lib/api/backend'

export type NicknameErrorCode =
	| 'INVALID'
	| 'NETWORK'
	| 'SESSION_EXPIRED'
	| 'RATE_LIMITED'
	| 'SERVER_ERROR'
	| 'SAVE_FAILED'

/** Erro de salvar o apelido, já classificado: a tela escolhe a mensagem pelo `code`. */
export class NicknameError extends Error {
	readonly code: NicknameErrorCode

	constructor(code: NicknameErrorCode) {
		super(code)
		this.name = 'NicknameError'
		this.code = code
	}
}

/**
 * Traduz o que o `PATCH /api/me` lançou. `ApiError` traz o status HTTP; qualquer outra coisa
 * lançada pelo `fetch` (TypeError) é rede.
 */
export function classifyNicknameError(error: unknown): NicknameErrorCode {
	if (!(error instanceof ApiError)) return 'NETWORK'

	if (error.status === 400) return 'INVALID'
	if (error.status === 401) return 'SESSION_EXPIRED'
	if (error.status === 429) return 'RATE_LIMITED'
	if (error.status >= 500) return 'SERVER_ERROR'
	return 'SAVE_FAILED'
}
