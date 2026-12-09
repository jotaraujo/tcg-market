import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterProvider,
} from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse, http } from 'msw'
import FavoriteButton from '@/components/favorites/FavoriteButton'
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

const CARD_ID = '46986414'
const NAME = 'Dark Magician'

// Roteador mínimo: a página do botão e um /login que expõe o `redirect`.
function renderButton(initialPath = '/cards?page=2') {
	const root = createRootRoute()
	const cards = createRoute({
		getParentRoute: () => root,
		path: '/cards',
		component: () => <FavoriteButton cardId={CARD_ID} cardName={NAME} />,
	})
	const login = createRoute({
		getParentRoute: () => root,
		path: '/login',
		validateSearch: (search: Record<string, unknown>) => ({
			redirect:
				typeof search.redirect === 'string' ? search.redirect : undefined,
		}),
		component: () => <p>Página de login</p>,
	})
	const router = createRouter({
		routeTree: root.addChildren([cards, login]),
		history: createMemoryHistory({ initialEntries: [initialPath] }),
	})
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	})
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	)
	return { router }
}

const login = () => {
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf('u1', 'ana@exemplo.com') },
		error: null,
	})
	useAuthStore
		.getState()
		.setAuthenticated({ id: 'u1', email: 'ana@exemplo.com', name: null })
}

const getButton = () =>
	screen.findByRole('button', { name: /favoritar dark magician/i })

beforeEach(() => {
	resetSupabaseMock()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
})

describe('FavoriteButton', () => {
	describe('when logged out', () => {
		beforeEach(() => useAuthStore.getState().setUnauthenticated())

		it('should send the user to /login remembering the current page', async () => {
			const user = userEvent.setup()
			const { router } = renderButton('/cards?page=2')

			await user.click(await getButton())

			await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
			expect(router.state.location.search).toMatchObject({
				redirect: '/cards?page=2',
			})
		})

		it('should not call the API', async () => {
			const hit = vi.fn()
			server.use(
				http.post('*/api/favorites', () => (hit(), HttpResponse.json({}))),
			)
			const user = userEvent.setup()
			renderButton()

			await user.click(await getButton())

			expect(hit).not.toHaveBeenCalled()
		})
	})

	it('should do nothing while the session is still being read', async () => {
		// status inicial = "loading": não pode mandar para /login (deslogaria quem só está carregando)
		// nem favoritar sem saber quem é.
		const user = userEvent.setup()
		const { router } = renderButton()

		await user.click(await getButton())

		expect(router.state.location.pathname).toBe('/cards')
	})

	describe('when logged in', () => {
		beforeEach(login)

		it('should favorite on click: pressed at once, saved on the server', async () => {
			// Resposta lenta: o botão não espera o servidor para mudar.
			server.use(
				http.post('*/api/favorites', async ({ request }) => {
					await delay(100)
					const { cardId } = (await request.json()) as { cardId: string }
					favoritesMock.seed([cardId])
					return HttpResponse.json({ cardId })
				}),
			)
			const user = userEvent.setup()
			renderButton()
			const button = await getButton()
			expect(button).toHaveAttribute('aria-pressed', 'false')

			await user.click(button)

			expect(button).toHaveAttribute('aria-pressed', 'true')
			await waitFor(() => expect(favoritesMock.ids).toEqual([CARD_ID]))
			expect(button).toHaveAttribute('aria-pressed', 'true')
		})

		it('should start pressed for a card that is already a favorite, and unfavorite on click', async () => {
			favoritesMock.seed([CARD_ID])
			const user = userEvent.setup()
			renderButton()
			const button = await getButton()
			await waitFor(() =>
				expect(button).toHaveAttribute('aria-pressed', 'true'),
			)
			expect(button).toHaveAttribute('title', 'Remover dos favoritos')

			await user.click(button)

			expect(button).toHaveAttribute('aria-pressed', 'false')
			await waitFor(() => expect(favoritesMock.ids).toEqual([]))
		})

		it('should revert and say so when the API fails', async () => {
			server.use(
				http.post('*/api/favorites', () =>
					HttpResponse.json(
						{ error: { code: 'INTERNAL', message: 'Erro interno.' } },
						{ status: 500 },
					),
				),
			)
			const user = userEvent.setup()
			renderButton()
			const button = await getButton()

			await user.click(button)

			expect(await screen.findByRole('alert')).toHaveTextContent(
				/não foi possível atualizar seus favoritos/i,
			)
			expect(button).toHaveAttribute('aria-pressed', 'false')
		})

		it('should explain the limit when the server refuses the 201st favorite', async () => {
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
			const user = userEvent.setup()
			renderButton()

			await user.click(await getButton())

			expect(await screen.findByRole('alert')).toHaveTextContent(
				/limite de 200/i,
			)
		})

		describe('animation', () => {
			const TRANSITION = 'transition-[opacity,filter,scale]'

			it('should NOT animate when a card that is already a favorite shows up pressed after loading', async () => {
				// A lista chega depois de a página montar: sem cuidado, todo coração favoritado
				// "piscaria" ao carregar.
				favoritesMock.seed([CARD_ID])
				renderButton()
				const button = await getButton()

				await waitFor(() =>
					expect(button).toHaveAttribute('aria-pressed', 'true'),
				)

				expect(button.innerHTML).not.toContain(TRANSITION)
			})

			it('should animate the icon swap once the user clicks', async () => {
				const user = userEvent.setup()
				renderButton()
				const button = await getButton()
				expect(button.innerHTML).not.toContain(TRANSITION)

				await user.click(button)

				expect(button.innerHTML).toContain(TRANSITION)
			})

			it('should keep both hearts hidden from assistive tech (the state is aria-pressed)', async () => {
				renderButton()
				const button = await getButton()

				const icons = button.querySelectorAll('svg')

				expect(icons).toHaveLength(2) // contorno + preenchido, cross-fade
				for (const icon of icons)
					expect(icon).toHaveAttribute('aria-hidden', 'true')
			})
		})

		it('should keep a stable accessible name and expose the state through aria-pressed', async () => {
			favoritesMock.seed([CARD_ID])
			renderButton()
			const button = await getButton()

			await waitFor(() =>
				expect(button).toHaveAttribute('aria-pressed', 'true'),
			)
			// O nome NÃO muda com o estado (o aria-pressed é que diz "ligado"): um leitor de
			// tela leria "Remover…, pressionado", que se contradiz.
			expect(button).toHaveAccessibleName(/favoritar dark magician/i)
		})
	})
})
