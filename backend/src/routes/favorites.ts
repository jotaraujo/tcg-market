import { Router } from 'express'
import { z } from 'zod'
import { sendError } from '../http/errors'
import { getIdentity } from '../middleware/requireAuth'
import { cardIdSchema } from '../schemas/favorites'
import {
	addFavorite,
	FavoritesLimitError,
	listFavorites,
	removeFavorite,
} from '../services/favoritesService'
import { ensureProfile } from '../services/profileService'

/**
 * Rotas de /api/favorites. Montadas atrás do `requireAuth` (ver app.ts).
 * O dono é sempre `getIdentity(res).userId` (do token); nada do corpo, da query ou
 * da URL decide de quem é o favorito.
 */
export const favoritesRouter = Router()

const bodySchema = z.object({ cardId: cardIdSchema })

const invalidInput = (res: Parameters<typeof sendError>[0]) =>
	sendError(res, 400, 'INVALID_INPUT', 'cardId inválido: use de 1 a 10 dígitos.')

favoritesRouter.get('/', async (_req, res, next) => {
	try {
		res.json({ cardIds: await listFavorites(getIdentity(res).userId) })
	} catch (error) {
		next(error)
	}
})

favoritesRouter.post('/', async (req, res, next) => {
	// Valida ANTES de escrever qualquer coisa (nem o Profile é criado com entrada inválida).
	const parsed = bodySchema.safeParse(req.body)
	if (!parsed.success) return invalidInput(res)

	try {
		// O FK exige o Profile: quem favorita antes de abrir o perfil também é criado aqui.
		const profile = await ensureProfile(getIdentity(res))
		await addFavorite(profile.id, parsed.data.cardId)
		res.json({ cardId: parsed.data.cardId })
	} catch (error) {
		if (error instanceof FavoritesLimitError) {
			return sendError(res, 409, 'FAVORITES_LIMIT', error.message)
		}
		next(error)
	}
})

favoritesRouter.delete('/:cardId', async (req, res, next) => {
	const parsed = cardIdSchema.safeParse(req.params.cardId)
	if (!parsed.success) return invalidInput(res)

	try {
		await removeFavorite(getIdentity(res).userId, parsed.data)
		res.status(204).end()
	} catch (error) {
		next(error)
	}
})
