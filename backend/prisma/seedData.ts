import type { PrismaClient } from '../src/generated/prisma/client'

// UUIDs fixos, fora de auth.users: servem só para desenvolvimento e testes.
export const SEED_USER_A = '00000000-0000-4000-8000-00000000000a'
export const SEED_USER_B = '00000000-0000-4000-8000-00000000000b'

/** Idempotente: rodar duas vezes deixa as mesmas contagens (2 perfis, 4 favoritos). */
export async function seedDatabase(client: PrismaClient): Promise<void> {
	await client.profile.upsert({
		where: { id: SEED_USER_A },
		update: {},
		create: { id: SEED_USER_A, name: 'Seed A' },
	})
	await client.profile.upsert({
		where: { id: SEED_USER_B },
		update: {},
		create: { id: SEED_USER_B, name: 'Seed B' },
	})

	await client.favoriteCard.createMany({
		data: [
			{ userId: SEED_USER_A, cardId: '46986414' },
			{ userId: SEED_USER_A, cardId: '89631139' },
			{ userId: SEED_USER_A, cardId: '74677422' },
			{ userId: SEED_USER_B, cardId: '46986414' },
		],
		skipDuplicates: true,
	})
}
