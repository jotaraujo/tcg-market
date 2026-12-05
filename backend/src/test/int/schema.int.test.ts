import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../lib/prisma'
import { resetDb } from '../helpers/db'

const userId = '11111111-1111-4111-8111-111111111111'

describe('schema do banco', () => {
	beforeEach(async () => {
		await resetDb()
		await prisma.profile.create({ data: { id: userId, name: 'Teste' } })
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('barra o segundo favorito igual no banco', async () => {
		await prisma.favoriteCard.create({ data: { userId, cardId: '46986414' } })

		await expect(
			prisma.favoriteCard.create({ data: { userId, cardId: '46986414' } }),
		).rejects.toMatchObject({ code: 'P2002' })
	})

	it('apagar o Profile apaga seus favoritos', async () => {
		await prisma.favoriteCard.createMany({
			data: [
				{ userId, cardId: '46986414' },
				{ userId, cardId: '89631139' },
			],
		})
		expect(await prisma.favoriteCard.count({ where: { userId } })).toBe(2)

		await prisma.profile.delete({ where: { id: userId } })

		expect(await prisma.favoriteCard.count({ where: { userId } })).toBe(0)
	})
})
