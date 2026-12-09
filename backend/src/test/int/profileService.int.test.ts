import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../lib/prisma'
import type { AuthIdentity } from '../../middleware/requireAuth'
import { ensureProfile } from '../../services/profileService'
import { resetDb } from '../helpers/db'

const identity: AuthIdentity = {
	userId: '00000000-0000-4000-8000-0000000000a1',
	email: 'ana@exemplo.com',
	name: 'Ana',
}

describe('ensureProfile', () => {
	beforeEach(async () => {
		await resetDb()
	})

	afterAll(async () => {
		await prisma.$disconnect()
	})

	it('primeira chamada cria o Profile com o id e o nome do token', async () => {
		const profile = await ensureProfile(identity)

		expect(profile).toMatchObject({ id: identity.userId, name: 'Ana' })
		expect(await prisma.profile.count()).toBe(1)
	})

	it('a segunda chamada devolve o mesmo Profile e não duplica', async () => {
		const first = await ensureProfile(identity)
		const second = await ensureProfile(identity)

		expect(second.id).toBe(first.id)
		expect(second.createdAt).toEqual(first.createdAt)
		expect(await prisma.profile.count()).toBe(1)
	})

	it('não sobrescreve o nome já gravado quando o token traz outro', async () => {
		await ensureProfile(identity)
		const again = await ensureProfile({ ...identity, name: 'Outro Nome' })

		expect(again.name).toBe('Ana')
	})

	it('aceita identidade sem nome (name null)', async () => {
		const profile = await ensureProfile({ ...identity, name: null })

		expect(profile.name).toBeNull()
	})

	it('chamadas simultâneas na primeira vez: todas resolvem e há um só Profile', async () => {
		// 10 em paralelo: com "buscar e depois criar" duas passariam pela busca
		// vazia e a segunda estouraria P2002 (unique) ou criaria duplicata.
		const results = await Promise.allSettled(
			Array.from({ length: 10 }, () => ensureProfile(identity)),
		)

		expect(results.map((r) => r.status)).toEqual(Array(10).fill('fulfilled'))
		expect(await prisma.profile.count()).toBe(1)
	})
})
