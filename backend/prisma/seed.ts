import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'
import { seedDatabase } from './seedData'
import { assertLocalDatabase } from './seedGuard'

// Entrada do `prisma db seed` (ver `migrations.seed` em prisma.config.ts).
assertLocalDatabase(process.env.DATABASE_URL)

const prisma = new PrismaClient({
	adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})

try {
	await seedDatabase(prisma)
	console.log('Seed concluído: 2 perfis, 4 favoritos.')
} finally {
	await prisma.$disconnect()
}
