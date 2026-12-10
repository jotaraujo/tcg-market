import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app'
import { prisma } from '../../lib/prisma'
import type { AuthIdentity, VerifyToken } from '../../middleware/requireAuth'
import { resetDb } from '../helpers/db'

const ana: AuthIdentity = {
	userId: '00000000-0000-4000-8000-0000000000a1',
	email: 'ana@exemplo.com',
	name: 'Ana',
}
const bruno: AuthIdentity = {
	userId: '00000000-0000-4000-8000-0000000000b2',
	email: 'bruno@exemplo.com',
	name: 'Bruno',
}

// Token "ana" e "bruno" valem; qualquer outro é inválido.
const verifyToken: VerifyToken = async (jwt) =>
	jwt === 'ana' ? ana : jwt === 'bruno' ? bruno : null

const app = createApp({ verifyToken })
const getMe = (token = 'ana') => request(app).get('/api/me').set('Authorization', `Bearer ${token}`)

describe('GET /api/me', () => {
	beforeEach(async () => {
		await resetDb()
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('primeira chamada cria o Profile e devolve favoritesCount 0; a segunda não duplica', async () => {
		const first = await getMe()
		expect(first.status).toBe(200)
		expect(first.body).toEqual({ id: ana.userId, name: 'Ana', avatarUrl: null, favoritesCount: 0 })
		expect(await prisma.profile.count()).toBe(1)

		const second = await getMe()
		expect(second.status).toBe(200)
		expect(second.body).toEqual(first.body)
		expect(await prisma.profile.count()).toBe(1)
	})

	it('duas chamadas simultâneas na primeira vez: ambas 200 e um só Profile', async () => {
		const [a, b] = await Promise.all([getMe(), getMe()])

		expect([a.status, b.status]).toEqual([200, 200])
		expect(await prisma.profile.count()).toBe(1)
	})

	it('conta só os favoritos de quem chamou', async () => {
		await prisma.profile.createMany({
			data: [
				{ id: ana.userId, name: 'Ana' },
				{ id: bruno.userId, name: 'Bruno' },
			],
		})
		await prisma.favoriteCard.createMany({
			data: [
				{ userId: ana.userId, cardId: '1' },
				{ userId: ana.userId, cardId: '2' },
				{ userId: bruno.userId, cardId: '3' },
			],
		})

		const res = await getMe('ana')

		expect(res.body.favoritesCount).toBe(2)
	})

	it('a identidade vem só do token: userId na query é ignorado e o e-mail não vaza', async () => {
		const res = await request(app)
			.get('/api/me')
			.query({ userId: bruno.userId })
			.set('Authorization', 'Bearer ana')

		expect(res.body.id).toBe(ana.userId)
		expect(res.body).not.toHaveProperty('email')
		expect(await prisma.profile.findUnique({ where: { id: bruno.userId } })).toBeNull()
	})

	it('401 sem token, e nenhum Profile é criado', async () => {
		const res = await request(app).get('/api/me')

		expect(res.status).toBe(401)
		expect(res.body.error.code).toBe('UNAUTHORIZED')
		expect(await prisma.profile.count()).toBe(0)
	})

	it('401 com token inválido, e nenhum Profile é criado', async () => {
		const res = await getMe('lixo')

		expect(res.status).toBe(401)
		expect(await prisma.profile.count()).toBe(0)
	})

	it('falha no banco → 500 genérico, sem vazar a causa', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.spyOn(prisma.favoriteCard, 'count').mockRejectedValueOnce(new Error('conexão com o banco caiu'))

		const res = await getMe()

		expect(res.status).toBe(500)
		expect(res.body).toEqual({ error: { code: 'INTERNAL', message: 'Erro interno.' } })
	})

	it('503 quando o Auth está fora do ar (não vira 401)', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		const down = createApp({
			verifyToken: async () => {
				throw new Error('auth fora do ar')
			},
		})

		const res = await request(down).get('/api/me').set('Authorization', 'Bearer ana')

		expect(res.status).toBe(503)
		expect(res.body.error.code).toBe('AUTH_UNAVAILABLE')
	})
})
