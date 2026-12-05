import 'dotenv/config'
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
	schema: 'prisma/schema.prisma',
	migrations: {
		path: 'prisma/migrations',
		seed: 'tsx prisma/seed.ts',
	},
	datasource: {
		url: env('DATABASE_URL'),
		// Sem shadowDatabaseUrl: com D2 = B o shadow só vê tabelas simples e o
		// Prisma cria o banco temporário sozinho no cluster local (spike (b)).
	},
})
