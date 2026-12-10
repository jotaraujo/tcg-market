import { Router } from 'express'
import { z } from 'zod'
import type { AppConfig } from '../config/env'
import { sendError } from '../http/errors'
import { prisma } from '../lib/prisma'
import { getIdentity } from '../middleware/requireAuth'
import { createAvatarUrlSchema } from '../schemas/avatar'
import { ensureProfile, setAvatarUrl } from '../services/profileService'

/**
 * Rotas de /api/me. Montadas atrás do `requireAuth` (ver app.ts).
 * Recebe só o que precisa da config: a URL do Supabase decide de qual bucket a foto pode vir.
 */
export function createMeRouter({ supabaseUrl }: Pick<AppConfig, 'supabaseUrl'>) {
	const router = Router()

	router.get('/', async (_req, res, next) => {
		try {
			// Quem é vem só do token; nada do corpo ou da query entra aqui.
			const profile = await ensureProfile(getIdentity(res))
			const favoritesCount = await prisma.favoriteCard.count({ where: { userId: profile.id } })

			res.json({
				id: profile.id,
				name: profile.name,
				avatarUrl: profile.avatarUrl,
				favoritesCount,
			})
		} catch (error) {
			// Express 4 não captura rejeição de handler async: sem o next(error) a requisição
			// pendura. O errorHandler responde 500 sem vazar detalhe.
			next(error)
		}
	})

	router.patch('/', async (req, res, next) => {
		const identity = getIdentity(res)

		// Sem a URL do Supabase não há como saber o que é uma foto válida: recusar tudo é o lado seguro.
		if (!supabaseUrl) {
			console.error('[me] SUPABASE_URL ausente: PATCH /api/me não consegue validar a foto')
			return sendError(res, 500, 'INTERNAL', 'Erro interno.')
		}

		// Valida ANTES de escrever (nem o Profile é criado com entrada inválida).
		const parsed = z
			.object({ avatarUrl: createAvatarUrlSchema(supabaseUrl, identity.userId) })
			.safeParse(req.body)
		if (!parsed.success) {
			return sendError(res, 400, 'INVALID_INPUT', 'avatarUrl inválida: use uma foto da sua própria pasta.')
		}

		try {
			const profile = await setAvatarUrl(identity, parsed.data.avatarUrl)
			res.json({ id: profile.id, avatarUrl: profile.avatarUrl })
		} catch (error) {
			next(error)
		}
	})

	return router
}
