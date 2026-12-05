import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'

// Uma única instância por processo (um pool de conexões só).
// Prisma 7 exige driver adapter: PrismaClient sem `adapter` dá erro.
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })

export const prisma = new PrismaClient({ adapter })
