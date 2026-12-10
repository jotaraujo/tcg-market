/** Resposta de GET /api/me (backend Express). */
export interface Me {
	id: string
	name: string | null
	/** Foto enviada pelo usuário (bucket `avatars`); `null` = nunca enviou. */
	avatarUrl: string | null
	favoritesCount: number
}
