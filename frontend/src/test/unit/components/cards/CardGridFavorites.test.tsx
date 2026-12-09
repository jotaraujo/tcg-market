import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetAuth } from '@/lib/auth'
import { useAuthStore } from '@/stores/useAuthStore'
import { cardsFixture } from '@/test/mocks/fixtures/cards'
import { favoritesMock } from '@/test/mocks/handlers/favorites'
import {
	resetSupabaseMock,
	sessionOf,
	supabaseMock,
} from '@/test/mocks/supabase'
import { renderApp } from '@/test/renderApp'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

// O jsdom não tem IntersectionObserver e a paginação não é o foco aqui.
vi.mock('@/hooks/useIntersectionObserver', () => ({
	useIntersectionObserver: vi.fn(() => vi.fn()),
}))

const first = cardsFixture[0]

// O 1º teste monta o app inteiro e carrega as cartas a frio; com a suíte toda competindo por
// CPU o 1 s padrão do findBy estoura. A folga é só para a espera, não afrouxa nenhuma asserção.
const findHeart = () =>
	screen.findByRole(
		'button',
		{ name: `Favoritar ${first.name}` },
		{ timeout: 5000 },
	)

const pathnameOf = (router: ReturnType<typeof renderApp>['router']) =>
	router.state.location.pathname

beforeEach(() => {
	resetSupabaseMock()
	resetAuth()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf('u1', 'ana@exemplo.com') },
		error: null,
	})
	useAuthStore
		.getState()
		.setAuthenticated({ id: 'u1', email: 'ana@exemplo.com', name: null })
})

describe('favorite button in the card grid', () => {
	it('should favorite the card WITHOUT opening its detail page', async () => {
		const user = userEvent.setup()
		const { router } = renderApp('/marketplace')
		const button = await findHeart()

		await user.click(button)

		expect(button).toHaveAttribute('aria-pressed', 'true')
		await waitFor(() => expect(favoritesMock.ids).toEqual([String(first.id)]))
		// O clique no coração não pode "vazar" para o link do cartão.
		expect(pathnameOf(router)).toBe('/marketplace')
	})

	it('should show a card that is already a favorite as pressed after loading', async () => {
		favoritesMock.seed([String(first.id)])
		renderApp('/marketplace')
		const button = await findHeart()

		await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'))
	})

	it('should keep the button outside the link (a button inside an <a> is invalid HTML)', async () => {
		renderApp('/marketplace')
		const button = await findHeart()

		expect(button.closest('a')).toBeNull()
	})
})

describe('favorite button in the card detail', () => {
	it('should favorite from the detail page', async () => {
		const user = userEvent.setup()
		renderApp(`/card/${first.id}`)
		const button = await findHeart()

		await user.click(button)

		expect(button).toHaveAttribute('aria-pressed', 'true')
		await waitFor(() => expect(favoritesMock.ids).toEqual([String(first.id)]))
	})
})
