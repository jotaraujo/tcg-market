import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { delay, HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import {
	favoritesKey,
	useFavorites,
	useFavoriteToggle,
} from '@/hooks/useFavorites'
import { useAuthStore } from '@/stores/useAuthStore'
import { favoritesMock } from '@/test/mocks/handlers/favorites'
import { server } from '@/test/mocks/server'
import {
	resetSupabaseMock,
	sessionOf,
	supabaseMock,
} from '@/test/mocks/supabase'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

function setup() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	})
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	return { queryClient, wrapper }
}

const login = (id = 'u1') => {
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf(id, 'ana@exemplo.com') },
		error: null,
	})
	useAuthStore
		.getState()
		.setAuthenticated({ id, email: 'ana@exemplo.com', name: null })
}

beforeEach(() => {
	resetSupabaseMock()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
})

describe('favoritesKey', () => {
	it('should include the user id so one user never reads the cache of another', () => {
		expect(favoritesKey('u1')).toEqual(['favorites', 'u1'])
		expect(favoritesKey('u1')).not.toEqual(favoritesKey('u2'))
	})
})

describe('useFavorites', () => {
	it('should load the ids of the logged-in user under a key with the user id', async () => {
		login('u1')
		favoritesMock.seed(['2', '1'])
		const { queryClient, wrapper } = setup()

		const { result } = renderHook(() => useFavorites(), { wrapper })

		await waitFor(() => expect(result.current.data).toEqual(['2', '1']))
		expect(queryClient.getQueryData(favoritesKey('u1'))).toEqual(['2', '1'])
		expect(queryClient.getQueryData(favoritesKey('u2'))).toBeUndefined()
	})

	it('should not call the API while there is no logged-in user', async () => {
		const hit = vi.fn()
		server.use(
			http.get(
				'*/api/favorites',
				() => (hit(), HttpResponse.json({ cardIds: [] })),
			),
		)
		const { wrapper } = setup()

		const { result } = renderHook(() => useFavorites(), { wrapper })

		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(result.current.status).toBe('pending')
		expect(hit).not.toHaveBeenCalled()
	})
})

describe('useFavoriteToggle', () => {
	it('should flip isFavorite at once, before the server answers, and end in sync with it', async () => {
		login()
		// Resposta lenta: prova que o ícone não espera o servidor.
		server.use(
			http.post('*/api/favorites', async ({ request }) => {
				await delay(100)
				const { cardId } = (await request.json()) as { cardId: string }
				favoritesMock.seed([cardId, ...favoritesMock.ids])
				return HttpResponse.json({ cardId })
			}),
		)
		const { wrapper } = setup()
		const { result } = renderHook(() => useFavoriteToggle('46986414'), {
			wrapper,
		})
		await waitFor(() => expect(result.current.isFavorite).toBe(false))

		act(() => result.current.toggle())

		await waitFor(() => expect(result.current.isFavorite).toBe(true))
		expect(result.current.isPending).toBe(true) // ainda esperando o servidor
		await waitFor(() => expect(result.current.isPending).toBe(false))
		expect(favoritesMock.ids).toEqual(['46986414'])
		expect(result.current.isFavorite).toBe(true)
	})

	it('should remove an existing favorite', async () => {
		login()
		favoritesMock.seed(['46986414'])
		const { wrapper } = setup()
		const { result } = renderHook(() => useFavoriteToggle('46986414'), {
			wrapper,
		})
		await waitFor(() => expect(result.current.isFavorite).toBe(true))

		act(() => result.current.toggle())

		await waitFor(() => expect(result.current.isFavorite).toBe(false))
		await waitFor(() => expect(favoritesMock.ids).toEqual([]))
	})

	it('should roll back and expose the error when the API fails', async () => {
		login()
		const { wrapper } = setup()
		const { result } = renderHook(() => useFavoriteToggle('46986414'), {
			wrapper,
		})
		await waitFor(() => expect(result.current.isFavorite).toBe(false))
		// A busca de reconciliação nunca volta: só a REVERSÃO pode explicar o ícone certo.
		server.use(
			http.post('*/api/favorites', () =>
				HttpResponse.json(
					{ error: { code: 'INTERNAL', message: 'Erro interno.' } },
					{ status: 500 },
				),
			),
			http.get('*/api/favorites', () => delay('infinite')),
		)

		act(() => result.current.toggle())

		await waitFor(() => expect(result.current.error).not.toBeNull())
		expect(result.current.error).toMatchObject({
			status: 500,
			code: 'INTERNAL',
		})
		expect(result.current.isFavorite).toBe(false) // voltou
	})

	it('should expose the limit error so the UI can explain it', async () => {
		login()
		server.use(
			http.post('*/api/favorites', () =>
				HttpResponse.json(
					{
						error: {
							code: 'FAVORITES_LIMIT',
							message: 'Limite de 200 favoritos atingido.',
						},
					},
					{ status: 409 },
				),
			),
		)
		const { wrapper } = setup()
		const { result } = renderHook(() => useFavoriteToggle('1'), { wrapper })
		await waitFor(() => expect(result.current.isFavorite).toBe(false))

		act(() => result.current.toggle())

		await waitFor(() =>
			expect(result.current.error).toMatchObject({ code: 'FAVORITES_LIMIT' }),
		)
		expect(result.current.isFavorite).toBe(false)
	})

	it('should run two quick clicks in order (POST then DELETE), end in sync and not flicker', async () => {
		login()
		// A 1ª resposta demora: o 2º clique acontece com o 1º pedido ainda no ar.
		server.use(
			http.post('*/api/favorites', async ({ request }) => {
				await delay(80)
				const { cardId } = (await request.json()) as { cardId: string }
				favoritesMock.seed([cardId, ...favoritesMock.ids])
				return HttpResponse.json({ cardId })
			}),
		)
		const { queryClient, wrapper } = setup()
		// Guarda cada valor de isFavorite que a tela chegou a ter.
		const seen: boolean[] = []
		const { result } = renderHook(
			() => {
				const toggle = useFavoriteToggle('7')
				seen.push(toggle.isFavorite)
				return toggle
			},
			{ wrapper },
		)
		await waitFor(() => expect(result.current.isFavorite).toBe(false))

		await waitFor(() => expect(queryClient.isFetching()).toBe(0)) // lista inicial carregada
		// A busca de reconciliação responde atrasada, com o estado de quando saiu.
		server.use(
			http.get('*/api/favorites', async () => {
				const snapshot = favoritesMock.ids
				await delay(150)
				return HttpResponse.json({ cardIds: snapshot })
			}),
		)

		// Dois cliques de verdade: eventos separados (favorita, depois desfavorita).
		await act(async () => result.current.toggle())
		await act(async () => result.current.toggle())

		// Espera TODAS as mutações (isPending do hook só olha a última).
		await waitFor(() => expect(queryClient.isMutating()).toBe(0))
		await waitFor(() => expect(queryClient.isFetching()).toBe(0))

		expect(favoritesMock.ids).toEqual([]) // servidor = tela
		expect(result.current.isFavorite).toBe(false)
		expect(result.current.error).toBeNull()
		// Sem piscar. O que se vê é no máximo "false… true… false…" (o true do 1º clique pode até
		// nem renderizar: o TanStack agrupa notificações). Piscar seria false→true→false→true.
		const shape = seen.map((value) => (value ? 't' : 'f')).join('')
		expect(shape).toMatch(/^f+t*f+$/)
	})

	it('should invalidate the profile so its favorites count refreshes', async () => {
		login('u1')
		const { queryClient, wrapper } = setup()
		queryClient.setQueryData(['me', 'u1'], {
			id: 'u1',
			name: 'Ana',
			favoritesCount: 0,
		})
		const { result } = renderHook(() => useFavoriteToggle('1'), { wrapper })
		await waitFor(() => expect(result.current.isFavorite).toBe(false))

		act(() => result.current.toggle())

		await waitFor(() =>
			expect(queryClient.getQueryState(['me', 'u1'])?.isInvalidated).toBe(true),
		)
	})

	it('should do nothing when nobody is logged in', async () => {
		const hit = vi.fn()
		server.use(
			http.post(
				'*/api/favorites',
				() => (hit(), HttpResponse.json({ cardId: '1' })),
			),
		)
		const { wrapper } = setup()
		const { result } = renderHook(() => useFavoriteToggle('1'), { wrapper })

		act(() => result.current.toggle())

		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(hit).not.toHaveBeenCalled()
		expect(result.current.isFavorite).toBe(false)
	})
})
