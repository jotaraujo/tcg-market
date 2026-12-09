/**
 * Cliente das rotas AUTENTICADAS do nosso backend Express (/api/me, /api/favorites).
 *
 * Diferente de `proxy.ts` (dados públicos de cartas, sem login), aqui toda chamada leva o
 * access token da sessão do Supabase. Quem a pessoa é, o servidor decide só pelo token.
 */

import { signOut } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

// Mesmo valor de proxy.ts: é o mesmo servidor Express.
const BASE =
	(import.meta.env.VITE_PROXY_URL as string) || 'http://localhost:3001'

// Erro do app: a UI trata `status`/`code`, nunca texto cru do servidor.
export class ApiError extends Error {
	readonly status: number
	readonly code: string

	constructor(status: number, code: string, message: string) {
		super(message)
		this.name = 'ApiError'
		this.status = status
		this.code = code
	}
}

// O servidor responde { error: { code, message } }; qualquer outra forma vira UNKNOWN.
async function toApiError(response: Response): Promise<ApiError> {
	try {
		const { error } = await response.json()
		if (typeof error?.code === 'string' && typeof error?.message === 'string') {
			return new ApiError(response.status, error.code, error.message)
		}
	} catch {
		// corpo vazio ou não-JSON (ex.: página de erro de um proxy)
	}
	return new ApiError(response.status, 'UNKNOWN', `Erro ${response.status}`)
}

export async function apiFetch<T>(
	path: string,
	init: RequestInit = {},
): Promise<T> {
	const { data } = await supabase.auth.getSession()
	const token = data.session?.access_token
	if (!token) {
		// Sem sessão não há o que enviar: nem gasta uma ida ao servidor.
		throw new ApiError(401, 'UNAUTHORIZED', 'Sem sessão ativa.')
	}

	const headers = new Headers(init.headers)
	if (init.body && !headers.has('Content-Type')) {
		headers.set('Content-Type', 'application/json')
	}
	// Por último: quem chama não consegue trocar a identidade enviada.
	headers.set('Authorization', `Bearer ${token}`)

	const response = await fetch(`${BASE}${path}`, { ...init, headers })

	if (response.status === 401) {
		// Token recusado = sessão perdida. O signOut dispara o SIGNED_OUT, que limpa o
		// cache e faz o watchSessionLoss levar a /login. (503 NÃO cai aqui: o token pode
		// estar ótimo e quem falhou foi o servidor.)
		await signOut().catch(() => {})
		throw await toApiError(response)
	}
	if (!response.ok) throw await toApiError(response)
	if (response.status === 204) return undefined as T

	return (await response.json()) as T
}
