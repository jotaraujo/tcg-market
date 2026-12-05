import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { assertLocalDatabase } from '../../../prisma/seedGuard'
import { seedDatabase } from '../../../prisma/seedData'
import { prisma } from '../../lib/prisma'
import { resetDb } from '../helpers/db'

describe('seed', () => {
	beforeEach(async () => {
		await resetDb()
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('seed duas vezes deixa as mesmas contagens', async () => {
		await seedDatabase(prisma)
		await seedDatabase(prisma)

		expect(await prisma.profile.count()).toBe(2)
		expect(await prisma.favoriteCard.count()).toBe(4)
	})
})

describe('assertLocalDatabase', () => {
	it('recusa banco que não é local', () => {
		expect(() =>
			assertLocalDatabase('postgresql://u:p@db.abc.supabase.co:5432/postgres'),
		).toThrow()
	})

	it('aceita banco local', () => {
		expect(() =>
			assertLocalDatabase('postgresql://postgres:postgres@127.0.0.1:54322/postgres'),
		).not.toThrow()
		expect(() => assertLocalDatabase('postgresql://u:p@localhost:5432/postgres')).not.toThrow()
	})

	it('recusa url inválida ou ausente', () => {
		expect(() => assertLocalDatabase('isso não é uma url')).toThrow()
		expect(() => assertLocalDatabase(undefined)).toThrow()
	})
})
