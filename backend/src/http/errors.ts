import type { ErrorRequestHandler, Response } from 'express'

export type ErrorCode =
	| 'UNAUTHORIZED'
	| 'AUTH_UNAVAILABLE'
	| 'RATE_LIMITED'
	| 'PAYLOAD_TOO_LARGE'
	| 'INVALID_JSON'
	| 'INVALID_INPUT'
	| 'FAVORITES_LIMIT'
	| 'INTERNAL'

/** Formato único de erro das rotas novas: { error: { code, message } }. */
export function sendError(res: Response, status: number, code: ErrorCode, message: string) {
	return res.status(status).json({ error: { code, message } })
}

/**
 * Último middleware do app. Erros do body-parser viram 4xx com código próprio;
 * qualquer outra coisa é 500 SEM detalhe (nem stack nem a mensagem do erro): o
 * motivo real vai só para o log do servidor.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
	if (res.headersSent) return next(error)

	if (error?.type === 'entity.too.large') {
		return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Corpo da requisição grande demais.')
	}
	if (error?.type === 'entity.parse.failed') {
		return sendError(res, 400, 'INVALID_JSON', 'JSON malformado.')
	}

	console.error('[errorHandler] erro não tratado:', error)
	sendError(res, 500, 'INTERNAL', 'Erro interno.')
}
