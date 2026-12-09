import type { Response } from 'express'

export type ErrorCode = 'UNAUTHORIZED' | 'AUTH_UNAVAILABLE' | 'INTERNAL'

/** Formato único de erro das rotas novas: { error: { code, message } }. */
export function sendError(res: Response, status: number, code: ErrorCode, message: string) {
	return res.status(status).json({ error: { code, message } })
}
