import { Router } from 'express'
import { prisma } from '../lib/prisma'
import { getIdentity } from '../middleware/requireAuth'
import { ensureProfile } from '../services/profileService'

/** Rotas de /api/me. Montadas atrás do `requireAuth` (ver app.ts). */
export const meRouter = Router()

meRouter.get('/', async (_req, res, next) => {
	try {
		// Quem é vem só do token; nada do corpo ou da query entra aqui.
		const profile = await ensureProfile(getIdentity(res))
		const favoritesCount = await prisma.favoriteCard.count({ where: { userId: profile.id } })

		res.json({ id: profile.id, name: profile.name, favoritesCount })
	} catch (error) {
		// Express 4 não captura rejeição de handler async: sem o next(error) a requisição
		// pendura. O errorHandler responde 500 sem vazar detalhe.
		next(error)
	}
})
