import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import { prisma } from '../../lib/prisma'
import type { AuthIdentity, VerifyToken } from '../../middleware/requireAuth'
import { createAvatarUrlSchema } from '../../schemas/avatar'
import { resetDb } from '../helpers/db'

const SUPABASE = 'http://127.0.0.1:14321'
const ana: AuthIdentity = { userId: '00000000-0000-4000-8000-0000000000a1', email: 'ana@x.com', name: 'Ana' }
const bruno: AuthIdentity = { userId: '00000000-0000-4000-8000-0000000000b2', email: 'bruno@x.com', name: 'Bruno' }

const verifyToken: VerifyToken = async (jwt) => (jwt === 'ana' ? ana : jwt === 'bruno' ? bruno : null)

const photo = (owner: AuthIdentity, file = '1733850000000.png') =>
	`${SUPABASE}/storage/v1/object/public/avatars/${owner.userId}/${file}`

describe('createAvatarUrlSchema', () => {
	const schema = createAvatarUrlSchema(SUPABASE, ana.userId)

	it.each([
		['png', photo(ana, 'foto.png')],
		['jpg', photo(ana, 'foto.jpg')],
		['jpeg maiúsculo', photo(ana, 'FOTO.JPEG')],
		['origem com barra final configurada', photo(ana)],
	])('aceita %s na pasta do dono', (_nome, url) => {
		expect(schema.safeParse(url).success).toBe(true)
	})

	it.each([
		['pasta de outro usuário', photo(bruno)],
		['origem de terceiros', `https://evil.example/storage/v1/object/public/avatars/${ana.userId}/a.png`],
		['bucket diferente', `${SUPABASE}/storage/v1/object/public/outro/${ana.userId}/a.png`],
		['extensão não permitida', photo(ana, 'a.gif')],
		['sem extensão', photo(ana, 'a')],
		['subpasta', photo(ana, 'sub/a.png')],
		['travessia de pasta', photo(ana, '../a.png')],
		['query string', `${photo(ana, 'a.png')}?x=1`],
		['fragmento', `${photo(ana, 'a.png')}#x`],
		['prefixo colado ao id (id maior)', `${SUPABASE}/storage/v1/object/public/avatars/${ana.userId}9/a.png`],
		['grande demais', photo(ana, `${'a'.repeat(500)}.png`)],
		['não é string', 42],
		['vazio', ''],
	])('recusa %s', (_nome, url) => {
		expect(schema.safeParse(url).success).toBe(false)
	})

	it('aceita um SUPABASE_URL com barra final ou caminho extra (só a origem conta)', () => {
		const withSlash = createAvatarUrlSchema(`${SUPABASE}/`, ana.userId)
		expect(withSlash.safeParse(photo(ana)).success).toBe(true)
	})
})

describe('PATCH /api/me', () => {
	const app = createApp({ verifyToken, config: { supabaseUrl: SUPABASE } })
	const patch = (body: unknown, token = 'ana') =>
		request(app).patch('/api/me').set('Authorization', `Bearer ${token}`).send(body as object)

	beforeEach(async () => {
		await resetDb()
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('sem token: 401 e nada é gravado', async () => {
		const res = await request(app).patch('/api/me').send({ avatarUrl: photo(ana) })

		expect(res.status).toBe(401)
		expect(await prisma.profile.count()).toBe(0)
	})

	it('grava a URL da própria pasta; GET /api/me passa a devolvê-la', async () => {
		await prisma.profile.create({ data: { id: ana.userId, name: 'Ana' } })

		const res = await patch({ avatarUrl: photo(ana) })

		expect(res.status).toBe(200)
		expect(res.body).toEqual({ id: ana.userId, avatarUrl: photo(ana) })

		const me = await request(app).get('/api/me').set('Authorization', 'Bearer ana')
		expect(me.body.avatarUrl).toBe(photo(ana))
	})

	it('cria o Profile se a primeira ação do usuário for enviar a foto', async () => {
		const res = await patch({ avatarUrl: photo(ana) })

		expect(res.status).toBe(200)
		const row = await prisma.profile.findUnique({ where: { id: ana.userId } })
		expect(row).toMatchObject({ name: 'Ana', avatarUrl: photo(ana) })
	})

	it('trocar a foto sobrescreve a URL anterior', async () => {
		await patch({ avatarUrl: photo(ana, 'a.png') })
		await patch({ avatarUrl: photo(ana, 'b.jpg') })

		const row = await prisma.profile.findUniqueOrThrow({ where: { id: ana.userId } })
		expect(row.avatarUrl).toBe(photo(ana, 'b.jpg'))
	})

	it('URL da pasta de OUTRO usuário: 400 e o Profile de ninguém muda', async () => {
		await prisma.profile.createMany({
			data: [
				{ id: ana.userId, name: 'Ana' },
				{ id: bruno.userId, name: 'Bruno' },
			],
		})

		const res = await patch({ avatarUrl: photo(bruno) }, 'ana')

		expect(res.status).toBe(400)
		expect(res.body.error.code).toBe('INVALID_INPUT')
		expect(await prisma.profile.count({ where: { avatarUrl: { not: null } } })).toBe(0)
	})

	it('o id do corpo é ignorado: quem é o dono vem só do token', async () => {
		await prisma.profile.createMany({
			data: [
				{ id: ana.userId, name: 'Ana' },
				{ id: bruno.userId, name: 'Bruno' },
			],
		})

		const res = await patch({ id: bruno.userId, userId: bruno.userId, avatarUrl: photo(ana) }, 'ana')

		expect(res.status).toBe(200)
		const rows = await prisma.profile.findMany({ orderBy: { name: 'asc' } })
		expect(rows.map((r) => [r.name, r.avatarUrl])).toEqual([
			['Ana', photo(ana)],
			['Bruno', null],
		])
	})

	it.each([
		['sem corpo', undefined],
		['corpo vazio', {}],
		['avatarUrl nula', { avatarUrl: null }],
		['URL de terceiros', { avatarUrl: 'https://evil.example/a.png' }],
	])('%s: 400 e nenhum Profile é criado', async (_nome, body) => {
		const res = await patch(body)

		expect(res.status).toBe(400)
		expect(await prisma.profile.count()).toBe(0)
	})

	it('sem SUPABASE_URL configurada: 500 genérico e nada é gravado', async () => {
		const semUrl = createApp({ verifyToken, config: { supabaseUrl: undefined } })

		const res = await request(semUrl)
			.patch('/api/me')
			.set('Authorization', 'Bearer ana')
			.send({ avatarUrl: photo(ana) })

		expect(res.status).toBe(500)
		expect(res.body).toEqual({ error: { code: 'INTERNAL', message: 'Erro interno.' } })
		expect(await prisma.profile.count()).toBe(0)
	})
})
