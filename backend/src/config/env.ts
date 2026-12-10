export type AppConfig = {
	/** Origens que o browser pode usar para chamar a API (CORS). */
	corsOrigins: string[]
	rateLimitWindowMs: number
	/** Requisições por janela, por IP, em /api/* (leitura e escrita somadas). */
	rateLimitMax: number
	/** Teto menor, só para métodos que escrevem (POST/PUT/PATCH/DELETE). */
	rateLimitWriteMax: number
	/** Quantos proxies confiáveis há na frente (para o IP real). Ausente = nenhum. */
	trustProxyHops?: number
	/** URL do projeto Supabase: define de qual bucket uma foto de perfil pode vir. */
	supabaseUrl?: string
}

function positiveInt(source: NodeJS.ProcessEnv, name: string, fallback: number): number {
	const raw = source[name]
	if (raw === undefined || raw.trim() === '') return fallback

	const value = Number(raw)
	if (!Number.isInteger(value) || value < 1) {
		// Falha na partida: um limite "NaN" desligaria a proteção sem avisar.
		throw new Error(`${name} deve ser um inteiro maior que 0 (recebido: "${raw}")`)
	}
	return value
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
	const origins = (source.CORS_ORIGINS ?? '')
		.split(',')
		.map((origin) => origin.trim())
		.filter(Boolean)

	return {
		corsOrigins: origins.length > 0 ? origins : ['http://localhost:3000'],
		rateLimitWindowMs: positiveInt(source, 'RATE_LIMIT_WINDOW_MS', 60_000),
		rateLimitMax: positiveInt(source, 'RATE_LIMIT_MAX', 100),
		rateLimitWriteMax: positiveInt(source, 'RATE_LIMIT_WRITE_MAX', 30),
		// Só quando o host tem proxy na frente (valor a confirmar no M12). Nunca `true`:
		// confiar em qualquer X-Forwarded-For deixaria o cliente forjar o IP e fugir do limite.
		trustProxyHops: source.TRUST_PROXY
			? positiveInt(source, 'TRUST_PROXY', 1)
			: undefined,
		supabaseUrl: source.SUPABASE_URL?.trim() || undefined,
	}
}
