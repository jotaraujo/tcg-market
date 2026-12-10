import cors from 'cors'
import express, { Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { type AppConfig, loadConfig } from './config/env'
import { errorHandler, sendError } from './http/errors'
import { verifyTokenWithSupabase } from './lib/supabaseAuth'
import { createRequireAuth, type VerifyToken } from './middleware/requireAuth'
import { favoritesRouter } from './routes/favorites'
import { createMeRouter } from './routes/me'
import { proxyService } from './services/proxyService'

type AppDeps = {
	/** Validador de token. Em produção é o do Supabase; os testes injetam um falso. */
	verifyToken?: VerifyToken
	/** Sobrescreve partes da config lida do ambiente (os testes usam limites baixos). */
	config?: Partial<AppConfig>
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function createApp({ verifyToken = verifyTokenWithSupabase, config: overrides }: AppDeps = {}) {
	const config = { ...loadConfig(), ...overrides }
	const app = express()
	const requireAuth = createRequireAuth(verifyToken)

	if (config.trustProxyHops !== undefined) app.set('trust proxy', config.trustProxyHops)

	const limiterBase = {
		windowMs: config.rateLimitWindowMs,
		standardHeaders: 'draft-7' as const,
		legacyHeaders: false,
		handler: (_req: Request, res: Response) =>
			sendError(res, 429, 'RATE_LIMITED', 'Muitas requisições. Tente novamente em instantes.'),
	}

	// Middlewares
	app.use(helmet())
	// Allowlist: origem fora da lista não recebe os cabeçalhos CORS e o browser bloqueia.
	app.use(cors({ origin: config.corsOrigins }))
	app.use(express.json({ limit: '10kb' }))

	// Dois limitadores independentes: um geral e outro, mais baixo, só para escrita.
	// Ficam antes das rotas: contam mesmo requisições que depois dariam 401/404.
	app.use('/api', rateLimit({ ...limiterBase, limit: config.rateLimitMax }))
	app.use(
		'/api',
		rateLimit({
			...limiterBase,
			limit: config.rateLimitWriteMax,
			skip: (req) => !WRITE_METHODS.has(req.method),
		}),
	)

	/**
	 * Rota Principal: Detalhes da Carta
	 * Busca metadados no YGOPRODECK e histórico de preços na JustTCG.
	 */
	const getQueryString = (value: unknown): string | undefined =>
		typeof value === 'string' && value.trim() !== '' ? value : undefined

	app.get('/api/tcg/:id', async (req: Request, res: Response) => {
		const { id } = req.params

		if (!/^\d+$/.test(id)) {
			return res.status(400).json({
				error: 'ID inválido',
				details: 'O ID da carta deve ser numérico.',
			})
		}

		const setCode = getQueryString(req.query.setCode)
		const rarity = getQueryString(req.query.rarity)

		try {
			const cardData = await proxyService.getCardFullData(id, setCode, rarity)
			res.json(cardData)
		} catch (error: any) {
			console.error(`[Server] Error processing request for card ${id}:`, error)

			// Verificação insensível a maiúsculas/minúsculas para "not found"
			if (error.message && error.message.toLowerCase().includes('not found')) {
				return res.status(404).json({
					error: 'Carta não encontrada',
					details: `O ID ${id} não existe no banco de dados do YGOPRODECK.`,
				})
			}

			res.status(500).json({
				error: 'Erro interno ao processar dados da carta',
				details: error.message,
			})
		}
	})

	// Rotas autenticadas (Phase 2): a guarda vem antes de qualquer acesso ao banco.
	app.use('/api/me', requireAuth, createMeRouter(config))
	app.use('/api/favorites', requireAuth, favoritesRouter)

	// Health Check
	app.get('/health', (req, res) => {
		res.status(200).json({ status: 'UP' })
	})

	// Sempre por último: captura o que as rotas passarem com next(error).
	app.use(errorHandler)

	return app
}
