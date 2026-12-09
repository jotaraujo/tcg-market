import { HttpResponse, http } from 'msw'

// Backend de mentira COM estado: a lista vive aqui e é zerada a cada teste
// (`resetFavoritesMock`, chamado no setup). Mais novo primeiro, como o backend real.
let store: string[] = []

export const favoritesMock = {
	get ids() {
		return [...store]
	},
	seed(ids: string[]) {
		store = [...ids]
	},
}

export function resetFavoritesMock() {
	store = []
}

const unauthorized = () =>
	HttpResponse.json(
		{
			error: { code: 'UNAUTHORIZED', message: 'Token ausente ou malformado.' },
		},
		{ status: 401 },
	)

const hasBearer = (request: Request) =>
	request.headers.get('authorization')?.startsWith('Bearer ') ?? false

export const favoritesHandlers = [
	http.get('*/api/favorites', ({ request }) => {
		if (!hasBearer(request)) return unauthorized()
		return HttpResponse.json({ cardIds: [...store] })
	}),

	http.post('*/api/favorites', async ({ request }) => {
		if (!hasBearer(request)) return unauthorized()
		const { cardId } = (await request.json()) as { cardId: string }
		if (!store.includes(cardId)) store = [cardId, ...store]
		return HttpResponse.json({ cardId })
	}),

	http.delete('*/api/favorites/:cardId', ({ request, params }) => {
		if (!hasBearer(request)) return unauthorized()
		store = store.filter((id) => id !== params.cardId)
		return new HttpResponse(null, { status: 204 })
	}),
]
