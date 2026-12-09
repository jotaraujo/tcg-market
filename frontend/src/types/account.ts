/** Resposta de GET /api/me (backend Express). */
export interface Me {
	id: string
	name: string | null
	favoritesCount: number
}
