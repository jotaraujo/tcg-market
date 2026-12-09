export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export type AuthProvider = 'email' | 'google'

export interface AuthUser {
	id: string
	email: string
	name: string | null
	// Os campos abaixo vêm do Supabase e só servem para mostrar a conta (perfil).
	// Opcionais para não obrigar cada fixture de teste a repeti-los; ausente = desconhecido.
	avatarUrl?: string | null
	/** ISO 8601 de quando a conta foi criada. */
	createdAt?: string | null
	provider?: AuthProvider | null
	emailVerified?: boolean
}

export interface AuthRouterContext {
	whenReady: () => Promise<void>
	getStatus: () => AuthStatus
}
