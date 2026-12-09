import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app'
import { prisma } from '../../lib/prisma'
import type { AuthIdentity, VerifyToken } from '../../middleware/requireAuth'
import { MAX_FAVORITES_PER_USER } from '../../services/favoritesService'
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

const verifyToken: VerifyToken = async (jwt) =>
	jwt === 'ana' ? ana : jwt === 'bruno' ? bruno : null

// Limites altos: os testes de teto fazem poucas chamadas, mas não queremos 429 por acidente.
const app = createApp({
	verifyToken,
	config: { rateLimitMax: 10_000, rateLimitWriteMax: 10_000 },
})

const as = (token: string) => ({
	list: () => request(app).get('/api/favorites').set('Authorization', `Bearer ${token}`),
	add: (body: unknown) =>
		request(app).post('/api/favorites').set('Authorization', `Bearer ${token}`).send(body as object),
	remove: (cardId: string) =>
		request(app).delete(`/api/favorites/${cardId}`).set('Authorization', `Bearer ${token}`),
})
const A = as('ana')
const B = as('bruno')

const ensureBothProfiles = () =>
	prisma.profile.createMany({
		data: [
			{ id: ana.userId, name: 'Ana' },
			{ id: bruno.userId, name: 'Bruno' },
		],
	})

describe('/api/favorites', () => {
	beforeEach(async () => {
		await resetDb()
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('POST duas vezes o mesmo cardId → 200 nas duas e uma linha no banco', async () => {
		const first = await A.add({ cardId: '46986414' })
		const second = await A.add({ cardId: '46986414' })

		expect([first.status, second.status]).toEqual([200, 200])
		expect(first.body).toEqual({ cardId: '46986414' })
		expect(await prisma.favoriteCard.count()).toBe(1)
	})

	it('GET devolve { cardIds } do mais novo para o mais antigo', async () => {
		await A.add({ cardId: '1' })
		await A.add({ cardId: '2' })

		const res = await A.list()

		expect(res.status).toBe(200)
		expect(res.body).toEqual({ cardIds: ['2', '1'] })
	})

	it('GET de quem nunca favoritou → lista vazia', async () => {
		const res = await A.list()

		expect(res.status).toBe(200)
		expect(res.body).toEqual({ cardIds: [] })
	})

	it('DELETE remove o favorito → 204; de um que não existe também → 204', async () => {
		await A.add({ cardId: '1' })

		expect((await A.remove('1')).status).toBe(204)
		expect((await A.remove('1')).status).toBe(204)
		expect((await A.list()).body).toEqual({ cardIds: [] })
	})

	it('GET devolve só os do próprio usuário; A não vê nem remove os de B', async () => {
		await ensureBothProfiles()
		await B.add({ cardId: '1' })

		expect((await A.list()).body).toEqual({ cardIds: [] })

		const res = await A.remove('1')
		expect(res.status).toBe(204)
		// O favorito de B continua no banco.
		expect(await prisma.favoriteCard.count({ where: { userId: bruno.userId } })).toBe(1)
	})

	it('o userId do corpo é ignorado: o favorito vai para quem tem o token', async () => {
		await ensureBothProfiles()

		await A.add({ cardId: '7', userId: bruno.userId })

		expect(await prisma.favoriteCard.count({ where: { userId: ana.userId } })).toBe(1)
		expect(await prisma.favoriteCard.count({ where: { userId: bruno.userId } })).toBe(0)
	})

	it('favoritar antes de qualquer /api/me cria o Profile', async () => {
		expect(await prisma.profile.count()).toBe(0)

		const res = await A.add({ cardId: '1' })

		expect(res.status).toBe(200)
		expect(await prisma.profile.findUnique({ where: { id: ana.userId } })).toMatchObject({
			name: 'Ana',
		})
	})

	it.each([
		['vazio', { cardId: '' }],
		['letras', { cardId: 'abc' }],
		['injeção', { cardId: '1;drop' }],
		['11 dígitos', { cardId: '12345678901' }],
		['número, não string', { cardId: 42 }],
		['sem cardId', {}],
	])('POST com cardId inválido (%s) → 400 INVALID_INPUT sem tocar o banco', async (_nome, body) => {
		const res = await A.add(body)

		expect(res.status).toBe(400)
		expect(res.body.error.code).toBe('INVALID_INPUT')
		// Nem o favorito nem o Profile: a validação vem antes de qualquer escrita.
		expect(await prisma.favoriteCard.count()).toBe(0)
		expect(await prisma.profile.count()).toBe(0)
	})

	it.each(['abc', '1;drop', '12345678901'])('DELETE /%s → 400 INVALID_INPUT', async (id) => {
		const res = await A.remove(id)

		expect(res.status).toBe(400)
		expect(res.body.error.code).toBe('INVALID_INPUT')
	})

	it('o 201º favorito → 409 FAVORITES_LIMIT e nada é gravado', async () => {
		await ensureBothProfiles()
		await prisma.favoriteCard.createMany({
			data: Array.from({ length: MAX_FAVORITES_PER_USER }, (_, i) => ({
				userId: ana.userId,
				cardId: String(i + 1),
			})),
		})

		const res = await A.add({ cardId: '999999' })

		expect(res.status).toBe(409)
		expect(res.body.error.code).toBe('FAVORITES_LIMIT')
		expect(await prisma.favoriteCard.count()).toBe(MAX_FAVORITES_PER_USER)
	})

	it.each([
		['GET', () => request(app).get('/api/favorites')],
		['POST', () => request(app).post('/api/favorites').send({ cardId: '1' })],
		['DELETE', () => request(app).delete('/api/favorites/1')],
	])('%s sem token → 401 e o banco não é tocado', async (_verbo, call) => {
		const res = await call()

		expect(res.status).toBe(401)
		expect(res.body.error.code).toBe('UNAUTHORIZED')
		expect(await prisma.profile.count()).toBe(0)
		expect(await prisma.favoriteCard.count()).toBe(0)
	})

	it('falha no banco → 500 genérico, sem vazar a causa', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.spyOn(prisma.favoriteCard, 'findMany').mockRejectedValueOnce(new Error('banco caiu'))

		const res = await A.list()

		expect(res.status).toBe(500)
		expect(res.body).toEqual({ error: { code: 'INTERNAL', message: 'Erro interno.' } })
	})
})
