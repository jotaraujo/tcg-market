import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../lib/prisma'
import { cardIdSchema } from '../../schemas/favorites'
import {
	addFavorite,
	FavoritesLimitError,
	listFavorites,
	MAX_FAVORITES_PER_USER,
	removeFavorite,
} from '../../services/favoritesService'
import { resetDb } from '../helpers/db'

const A = '00000000-0000-4000-8000-0000000000a1'
const B = '00000000-0000-4000-8000-0000000000b2'

/** Cria `count` favoritos direto no banco (cardIds '1'..'count'), sem passar pelo serviço. */
async function seedFavorites(userId: string, count: number) {
	await prisma.favoriteCard.createMany({
		data: Array.from({ length: count }, (_, i) => ({ userId, cardId: String(i + 1) })),
	})
}

describe('favoritesService', () => {
	beforeEach(async () => {
		await resetDb()
		await prisma.profile.createMany({
			data: [
				{ id: A, name: 'Ana' },
				{ id: B, name: 'Bruno' },
			],
		})
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('favoritar duas vezes o mesmo cardId deixa uma só linha', async () => {
		await addFavorite(A, '46986414')
		await addFavorite(A, '46986414')

		expect(await prisma.favoriteCard.count({ where: { userId: A } })).toBe(1)
	})

	it('listFavorites devolve só os do dono, do mais novo para o mais antigo', async () => {
		await addFavorite(A, '1')
		await addFavorite(A, '2')
		await addFavorite(A, '3')
		await addFavorite(B, '99')

		expect(await listFavorites(A)).toEqual(['3', '2', '1'])
		expect(await listFavorites(B)).toEqual(['99'])
	})

	it('removeFavorite remove só o do dono e é idempotente', async () => {
		await addFavorite(A, '1')
		await addFavorite(B, '1')

		await removeFavorite(A, '1')
		await removeFavorite(A, '1') // já não existe: não lança

		expect(await listFavorites(A)).toEqual([])
		expect(await listFavorites(B)).toEqual(['1']) // o de B continua
	})

	it('o favorito acima do teto lança FavoritesLimitError e não grava', async () => {
		await seedFavorites(A, MAX_FAVORITES_PER_USER)

		await expect(addFavorite(A, '999999')).rejects.toBeInstanceOf(FavoritesLimitError)
		expect(await prisma.favoriteCard.count({ where: { userId: A } })).toBe(MAX_FAVORITES_PER_USER)
	})

	it('no teto, repetir um favorito que já existe continua sendo sucesso', async () => {
		await seedFavorites(A, MAX_FAVORITES_PER_USER)

		await expect(addFavorite(A, '1')).resolves.toBeUndefined()
	})

	it('o teto é por usuário: lotar A não bloqueia B', async () => {
		await seedFavorites(A, MAX_FAVORITES_PER_USER)

		await expect(addFavorite(B, '1')).resolves.toBeUndefined()
	})

	it('corrida no último lugar: só uma das chamadas simultâneas entra', async () => {
		await seedFavorites(A, MAX_FAVORITES_PER_USER - 1)

		// Aquece o pool: com conexões frias o Prisma serializa as chamadas e a corrida some
		// (o teste passaria mesmo sem a trava).
		await Promise.all(Array.from({ length: 8 }, () => prisma.profile.count()))

		// Sem trava, todas leem count = 199 e todas passam: terminaria com 206.
		const results = await Promise.allSettled(
			Array.from({ length: 6 }, (_, i) => addFavorite(A, String(1000 + i))),
		)

		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
		const rejected = results.filter((r) => r.status === 'rejected')
		expect(rejected).toHaveLength(5)
		for (const r of rejected) expect(r.reason).toBeInstanceOf(FavoritesLimitError)
		expect(await prisma.favoriteCard.count({ where: { userId: A } })).toBe(MAX_FAVORITES_PER_USER)
	})
})

describe('cardIdSchema', () => {
	it.each(['1', '46986414', '1234567890'])('aceita %s', (id) => {
		expect(cardIdSchema.safeParse(id).success).toBe(true)
	})

	it.each(['', 'abc', '1;drop', '12345678901', ' 1', '1.5', '-1', 42, null, undefined])(
		'recusa %s',
		(id) => {
			expect(cardIdSchema.safeParse(id).success).toBe(false)
		},
	)
})
