import express from 'express'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import {
	type AuthIdentity,
	createRequireAuth,
	getIdentity,
	type VerifyToken,
} from '../../middleware/requireAuth'

const identity: AuthIdentity = { userId: 'u-token', email: 'ana@exemplo.com', name: 'Ana' }

// App mínimo só com a rota protegida. `reached` representa qualquer handler que
// toque o banco: se a guarda barrar, ele nunca roda.
function buildApp(verifyToken: VerifyToken) {
	const reached = vi.fn()
	const app = express()
	app.use(express.json())
	app.all('/_probe', createRequireAuth(verifyToken), (_req, res) => {
		reached()
		res.json({ userId: getIdentity(res).userId })
	})
	return { app, reached }
}

const acceptOnlyGood: VerifyToken = async (jwt) => (jwt === 'good' ? identity : null)

describe('requireAuth', () => {
	it('sem Authorization → 401 UNAUTHORIZED e nada depois da guarda roda', async () => {
		const verifyToken = vi.fn(acceptOnlyGood)
		const { app, reached } = buildApp(verifyToken)

		const res = await request(app).get('/_probe')

		expect(res.status).toBe(401)
		expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: expect.any(String) } })
		expect(verifyToken).not.toHaveBeenCalled()
		expect(reached).not.toHaveBeenCalled()
	})

	it.each(['Token good', 'Bearer', 'Bearer ', 'Basic Z29vZA==', 'Bearer good extra'])(
		'cabeçalho malformado (%j) → 401 sem consultar o Supabase',
		async (header) => {
			const verifyToken = vi.fn(acceptOnlyGood)
			const { app, reached } = buildApp(verifyToken)

			const res = await request(app).get('/_probe').set('Authorization', header)

			expect(res.status).toBe(401)
			expect(res.body.error.code).toBe('UNAUTHORIZED')
			expect(verifyToken).not.toHaveBeenCalled()
			expect(reached).not.toHaveBeenCalled()
		},
	)

	it('token que o Supabase recusa → 401', async () => {
		const { app, reached } = buildApp(acceptOnlyGood)

		const res = await request(app).get('/_probe').set('Authorization', 'Bearer ruim')

		expect(res.status).toBe(401)
		expect(res.body.error.code).toBe('UNAUTHORIZED')
		expect(reached).not.toHaveBeenCalled()
	})

	it('token válido → segue com o userId vindo do token, ignorando userId do corpo e da query', async () => {
		const { app, reached } = buildApp(acceptOnlyGood)

		const res = await request(app)
			.post('/_probe?userId=hacker')
			.set('Authorization', 'Bearer good')
			.send({ userId: 'hacker' })

		expect(res.status).toBe(200)
		expect(res.body).toEqual({ userId: 'u-token' })
		expect(reached).toHaveBeenCalledOnce()
	})

	it('aceita o esquema "bearer" em minúsculas (RFC 7235: esquema não diferencia caixa)', async () => {
		const { app } = buildApp(acceptOnlyGood)

		const res = await request(app).get('/_probe').set('Authorization', 'bearer good')

		expect(res.status).toBe(200)
	})

	it('falha de infraestrutura ao validar → 503 AUTH_UNAVAILABLE, não 401', async () => {
		const down: VerifyToken = async () => {
			throw new Error('Auth fora do ar')
		}
		const { app, reached } = buildApp(down)
		const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})

		const res = await request(app).get('/_probe').set('Authorization', 'Bearer good')

		expect(res.status).toBe(503)
		expect(res.body.error.code).toBe('AUTH_UNAVAILABLE')
		expect(reached).not.toHaveBeenCalled()
		errorLog.mockRestore()
	})

	it('getIdentity fora de rota protegida lança em vez de devolver undefined', () => {
		expect(() => getIdentity({ locals: {} } as never)).toThrow()
	})
})
