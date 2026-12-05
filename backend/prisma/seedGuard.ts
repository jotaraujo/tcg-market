/**
 * O seed apaga e recria dados de teste: só pode rodar em banco local.
 * Lança se a URL estiver ausente, for inválida ou apontar para outro host.
 */
export function assertLocalDatabase(url: string | undefined): void {
	if (!url) throw new Error('DATABASE_URL ausente: o seed só roda em banco local.')

	let host: string
	try {
		host = new URL(url).hostname
	} catch {
		throw new Error('DATABASE_URL inválida: o seed só roda em banco local.')
	}

	if (host !== '127.0.0.1' && host !== 'localhost') {
		throw new Error(`O seed recusou o host "${host}": só banco local.`)
	}
}
