import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import { prisma } from '../../lib/prisma'
import type { AuthIdentity, VerifyToken } from '../../middleware/requireAuth'
import { nicknameSchema } from '../../schemas/nickname'
import { resetDb } from '../helpers/db'

const ana: AuthIdentity = { userId: '00000000-0000-4000-8000-0000000000a1', email: 'ana@x.com', name: 'Ana Google' }
const bruno: AuthIdentity = { userId: '00000000-0000-4000-8000-0000000000b2', email: 'bruno@x.com', name: 'Bruno' }

const verifyToken: VerifyToken = async (jwt) => (jwt === 'ana' ? ana : jwt === 'bruno' ? bruno : null)

describe('nicknameSchema', () => {
	it.each([
		['mínimo de 2', 'Jo', 'Jo'],
		['máximo de 30', 'a'.repeat(30), 'a'.repeat(30)],
		['com acento e espaço', 'João Paulo', 'João Paulo'],
		['emoji', 'Duelista 🐉', 'Duelista 🐉'],
		['apara as pontas', '  Ana  ', 'Ana'],
	])('aceita %s', (_nome, entrada, saida) => {
		expect(nicknameSchema.parse(entrada)).toBe(saida)
	})

	it.each([
		['1 caractere', 'a'],
		['só espaços', '     '],
		['1 letra com espaços (o trim vem antes do mínimo)', '  a  '],
		['31 caracteres', 'a'.repeat(31)],
		['quebra de linha', 'Ana\nSilva'],
		['tab', 'Ana\tSilva'],
		['zero-width space', 'An​a'],
		['inversão de direção do texto', 'Ana‮aca'],
		['vazio', ''],
		['número', 42],
		['nulo', null],
	])('recusa %s', (_nome, entrada) => {
		expect(nicknameSchema.safeParse(entrada).success).toBe(false)
	})
})

describe('PATCH /api/me com { name }', () => {
	const app = createApp({ verifyToken, config: { supabaseUrl: 'http://127.0.0.1:14321' } })
	const patch = (body: unknown, token = 'ana') =>
		request(app).patch('/api/me').set('Authorization', `Bearer ${token}`).send(body as object)

	beforeEach(async () => {
		await resetDb()
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('sem token: 401 e nada é gravado', async () => {
		const res = await request(app).patch('/api/me').send({ name: 'Novo' })

		expect(res.status).toBe(401)
		expect(await prisma.profile.count()).toBe(0)
	})

	it('troca o apelido de um Profile que já existe, aparado', async () => {
		await prisma.profile.create({ data: { id: ana.userId, name: 'Ana Google' } })

		const res = await patch({ name: '  Ana Duelista  ' })

		expect(res.status).toBe(200)
		expect(res.body).toEqual({ id: ana.userId, name: 'Ana Duelista' })
		expect((await prisma.profile.findUniqueOrThrow({ where: { id: ana.userId } })).name).toBe('Ana Duelista')
	})

	it('cria o Profile já com o apelido quando ele ainda não existe', async () => {
		const res = await patch({ name: 'Ana Duelista' })

		expect(res.status).toBe(200)
		expect(await prisma.profile.count()).toBe(1)
		expect((await prisma.profile.findUniqueOrThrow({ where: { id: ana.userId } })).name).toBe('Ana Duelista')
	})

	it('o apelido vale no GET /api/me e o login seguinte não o sobrescreve com o nome do token', async () => {
		await patch({ name: 'Ana Duelista' })

		const me = await request(app).get('/api/me').set('Authorization', 'Bearer ana')

		expect(me.body.name).toBe('Ana Duelista')
	})

	it('só mexe em quem está no token: o outro usuário não muda', async () => {
		await prisma.profile.createMany({
			data: [
				{ id: ana.userId, name: 'Ana Google' },
				{ id: bruno.userId, name: 'Bruno' },
			],
		})

		await patch({ name: 'Ana Duelista' }, 'ana')

		const rows = await prisma.profile.findMany({ orderBy: { id: 'asc' }, select: { id: true, name: true } })
		expect(rows).toEqual([
			{ id: ana.userId, name: 'Ana Duelista' },
			{ id: bruno.userId, name: 'Bruno' },
		])
	})

	it('o id do corpo é ignorado: quem manda é o token', async () => {
		const res = await patch({ name: 'Novo', id: bruno.userId })

		// `strict`: campo extra é recusado em vez de ignorado em silêncio.
		expect(res.status).toBe(400)
		expect(await prisma.profile.count()).toBe(0)
	})

	it.each([
		['1 caractere', { name: 'a' }],
		['31 caracteres', { name: 'a'.repeat(31) }],
		['só espaços', { name: '   ' }],
		['nome nulo', { name: null }],
		['nome numérico', { name: 7 }],
		['com quebra de linha', { name: 'a\nb' }],
		['junto com avatarUrl', { name: 'Novo', avatarUrl: 'https://evil.example/a.png' }],
	])('recusa %s: 400 INVALID_INPUT e nada é gravado', async (_nome, body) => {
		const res = await patch(body)

		expect(res.status).toBe(400)
		expect(res.body.error.code).toBe('INVALID_INPUT')
		expect(await prisma.profile.count()).toBe(0)
	})

	it('não quebra o caminho da foto: sem `name` o corpo continua sendo avaliado como avatarUrl', async () => {
		const res = await patch({ avatarUrl: 'https://evil.example/a.png' })

		expect(res.status).toBe(400)
		expect(res.body.error.message).toMatch(/avatarUrl/)
	})
})
