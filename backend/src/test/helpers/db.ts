import pg from 'pg'

const TABLES = ['FavoriteCard', 'Profile']

/**
 * Esvazia as tabelas do app entre testes. Recusa qualquer banco que não seja
 * local: o TRUNCATE nunca deve rodar no projeto hospedado.
 */
export async function resetDb(): Promise<void> {
	const url = process.env.DATABASE_URL
	if (!url) throw new Error('DATABASE_URL ausente: copie .env.test.example para .env.test')

	const host = new URL(url).hostname
	if (host !== '127.0.0.1' && host !== 'localhost') {
		throw new Error(`resetDb recusou o host "${host}": só banco local.`)
	}

	const client = new pg.Client({ connectionString: url })
	await client.connect()
	try {
		// Antes do T14 as tabelas ainda não existem: trunca só as que existem.
		const { rows } = await client.query<{ name: string }>(
			`select name from unnest($1::text[]) as name where to_regclass('public."' || name || '"') is not null`,
			[TABLES],
		)
		if (rows.length > 0) {
			const list = rows.map((r) => `public."${r.name}"`).join(', ')
			await client.query(`truncate table ${list} restart identity cascade`)
		}
	} finally {
		await client.end()
	}
}
