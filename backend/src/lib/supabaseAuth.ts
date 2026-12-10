import 'dotenv/config'
import { createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import type { VerifyToken } from '../middleware/requireAuth'
import { sanitizeIdentityName } from '../schemas/nickname'

// Só a publishable key: este cliente apenas pergunta ao Auth "quem é o dono deste token".
// A secret key (service_role) NUNCA entra no Express (ver CLAUDE.md, Restrições).
let client: SupabaseClient | undefined

// Criado na primeira chamada: importar o módulo (ex.: nos testes) não exige variáveis de ambiente.
function getClient(): SupabaseClient {
	if (client) return client

	const url = process.env.SUPABASE_URL
	const key = process.env.SUPABASE_PUBLISHABLE_KEY
	if (!url || !key) {
		throw new Error('SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY são obrigatórias no backend/.env')
	}

	// Servidor sem sessão própria: nada de persistir nem renovar token.
	client = createClient(url, key, {
		auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
	})
	return client
}

/**
 * Nome de exibição do token: `full_name` (Google) e, se ele não servir, `name` (cadastro com
 * apelido). Cada candidato é limpo por `sanitizeIdentityName`; o primeiro que sobrar vale.
 */
export function nameFromMetadata(meta: Record<string, unknown> | undefined): string | null {
	return sanitizeIdentityName(meta?.full_name) ?? sanitizeIdentityName(meta?.name)
}

/**
 * RD-009: validação remota (`getUser`): cada chamada pergunta ao Auth, então logout
 * e usuário banido valem na hora. Trocar por `getClaims` (verificação local por JWKS)
 * mexe só nesta função.
 */
export const verifyTokenWithSupabase: VerifyToken = async (jwt) => {
	const { data, error } = await getClient().auth.getUser(jwt)

	if (error) {
		// Rede fora ou 5xx do Auth: não sabemos se o token é bom. Sobe como falha (→ 503).
		if (isAuthRetryableFetchError(error)) throw error
		return null
	}
	if (!data.user) return null

	const { id, email, user_metadata: meta } = data.user
	return {
		userId: id,
		email: email ?? '',
		// Só para exibição: vem do provedor (Google) ou do cadastro e não é fonte de verdade.
		// Editável pelo próprio usuário, por isso é limpo (ver `sanitizeIdentityName`).
		name: nameFromMetadata(meta),
	}
}
