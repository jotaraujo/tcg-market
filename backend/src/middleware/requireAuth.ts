import type { RequestHandler, Response } from 'express'
import { sendError } from '../http/errors'

/** Quem está chamando, segundo o token já validado (nunca segundo o corpo ou a query). */
export type AuthIdentity = { userId: string; email: string; name: string | null }

/**
 * Valida um JWT. Devolve a identidade, ou `null` se o token for inválido/expirado.
 * Lança se não conseguir validar (ex.: Auth fora do ar): isso NÃO é "token ruim".
 */
export type VerifyToken = (jwt: string) => Promise<AuthIdentity | null>

// Esquema "Bearer" não diferencia caixa (RFC 7235); exige exatamente um token depois.
const BEARER = /^Bearer\s+(\S+)$/i

export function createRequireAuth(verifyToken: VerifyToken): RequestHandler {
	return async (req, res, next) => {
		const jwt = BEARER.exec(req.headers.authorization ?? '')?.[1]
		if (!jwt) {
			return sendError(res, 401, 'UNAUTHORIZED', 'Token ausente ou malformado.')
		}

		try {
			const identity = await verifyToken(jwt)
			if (!identity) {
				return sendError(res, 401, 'UNAUTHORIZED', 'Token inválido ou expirado.')
			}
			res.locals.identity = identity
			next()
		} catch (error) {
			// 503, não 401: o token pode estar ótimo; quem falhou foi a validação.
			// Um 401 aqui faria o frontend deslogar o usuário por um problema nosso.
			console.error('[requireAuth] falha ao validar o token:', error)
			sendError(res, 503, 'AUTH_UNAVAILABLE', 'Não foi possível validar o token agora.')
		}
	}
}

/** Lê a identidade posta pela guarda. Lança se chamado em rota sem `requireAuth`. */
export function getIdentity(res: Response): AuthIdentity {
	const identity = res.locals.identity as AuthIdentity | undefined
	if (!identity) {
		throw new Error('getIdentity chamado em rota sem requireAuth')
	}
	return identity
}
