import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse, http } from 'msw'
import { resetAuth } from '@/lib/auth'
import { useAuthStore } from '@/stores/useAuthStore'
import { cardsFixture } from '@/test/mocks/fixtures/cards'
import { favoritesMock } from '@/test/mocks/handlers/favorites'
import { server } from '@/test/mocks/server'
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

const nameOf = (id: number) => `Carta de Teste ${id}`

// Montar o app inteiro a frio pode passar de 1 s com a suíte toda competindo por CPU.
const SLOW = { timeout: 5000 }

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

describe('FavoritesPage', () => {
	it('should list the favorite cards, newest first, each one linking to its detail page', async () => {
		favoritesMock.seed(['30', '5', '12'])
		renderApp('/favorites')

		const links = await screen.findAllByRole(
			'link',
			{ name: /Carta de Teste/ },
			SLOW,
		)

		expect(links.map((link) => link.getAttribute('href'))).toEqual([
			expect.stringContaining('/card/30'),
			expect.stringContaining('/card/5'),
			expect.stringContaining('/card/12'),
		])
		expect(screen.getByText(nameOf(30))).toBeInTheDocument()
	})

	it('should show an empty state with a link to the Marketplace when there are no favorites', async () => {
		renderApp('/favorites')

		expect(
			await screen.findByText(/nenhuma carta favoritada/i, {}, SLOW),
		).toBeInTheDocument()
		expect(
			screen.getByRole('link', { name: /explorar o marketplace/i }),
		).toHaveAttribute('href', '/marketplace')
		expect(screen.queryByRole('list')).not.toBeInTheDocument()
	})

	it('should not break the list when one id is unknown to the card API', async () => {
		favoritesMock.seed(['5', '999', '12'])
		renderApp('/favorites')

		expect(await screen.findByText(nameOf(5), {}, SLOW)).toBeInTheDocument()
		expect(screen.getByText(nameOf(12))).toBeInTheDocument()
		expect(screen.getAllByRole('listitem')).toHaveLength(2)
	})

	it('should make more than one call to the card API for more than 50 favorites', async () => {
		favoritesMock.seed(Array.from({ length: 60 }, (_, i) => String(i + 1)))
		const fetchSpy = vi.spyOn(globalThis, 'fetch')
		renderApp('/favorites')

		await screen.findByText(nameOf(1), {}, SLOW)

		const cardCalls = fetchSpy.mock.calls.filter(([input]) =>
			String(input instanceof Request ? input.url : input).includes('id='),
		)
		expect(cardCalls).toHaveLength(2)
	})

	it('should remove a card from the list as soon as it is unfavorited, without a loading flash', async () => {
		const user = userEvent.setup()
		favoritesMock.seed(['5', '12'])
		renderApp('/favorites')
		await screen.findByText(nameOf(5), {}, SLOW)
		// A nova busca (lista sem a carta) fica LENTA: se a tela dependesse dela, a carta
		// removida ficaria por 600 ms, ou a página cairia no skeleton enquanto espera.
		server.use(
			http.get('https://db.ygoprodeck.com/api/v7/cardinfo.php', async () => {
				await delay(600)
				return HttpResponse.json({ data: [cardsFixture[11]] })
			}),
		)

		await user.click(
			screen.getByRole('button', { name: `Favoritar ${nameOf(5)}` }),
		)

		await waitFor(
			() => expect(screen.queryByText(nameOf(5))).not.toBeInTheDocument(),
			{ timeout: 300 },
		)
		// A outra carta continua na tela o tempo todo: nada de skeleton no meio.
		expect(screen.getByText(nameOf(12))).toBeInTheDocument()
		expect(screen.queryByLabelText(/carregando favoritos/i)).toBeNull()
		await waitFor(() => expect(favoritesMock.ids).toEqual(['12']))
	})

	it('should show the empty state after the last favorite is removed', async () => {
		const user = userEvent.setup()
		favoritesMock.seed(['5'])
		renderApp('/favorites')
		await screen.findByText(nameOf(5), {}, SLOW)

		await user.click(
			screen.getByRole('button', { name: `Favoritar ${nameOf(5)}` }),
		)

		expect(
			await screen.findByText(/nenhuma carta favoritada/i),
		).toBeInTheDocument()
	})

	it('should offer a retry when the card API fails, and recover', async () => {
		const user = userEvent.setup()
		favoritesMock.seed(['5'])
		server.use(
			http.get(
				'https://db.ygoprodeck.com/api/v7/cardinfo.php',
				() => new HttpResponse(null, { status: 500 }),
				{ once: true },
			),
		)
		renderApp('/favorites')

		const retry = await screen.findByRole(
			'button',
			{ name: /tentar novamente/i },
			SLOW,
		)
		await user.click(retry)

		expect(await screen.findByText(nameOf(5))).toBeInTheDocument()
	})

	it('should offer a retry when the favorites list itself fails to load', async () => {
		server.use(
			http.get(
				'*/api/favorites',
				() => new HttpResponse(null, { status: 500 }),
			),
		)
		renderApp('/favorites')

		expect(
			await screen.findByRole('button', { name: /tentar novamente/i }, SLOW),
		).toBeInTheDocument()
	})

	it('should show a loading placeholder while the favorites load', async () => {
		favoritesMock.seed(['5'])
		renderApp('/favorites')

		expect(await screen.findByLabelText(/carregando favoritos/i)).toBeVisible()
		expect(await screen.findByText(nameOf(5), {}, SLOW)).toBeInTheDocument()
	})

	it('should show the number of favorites', async () => {
		favoritesMock.seed(['5', '12', '30'])
		renderApp('/favorites')

		const heading = await screen.findByRole(
			'heading',
			{ name: /favoritos/i },
			SLOW,
		)
		await screen.findByText(nameOf(5), {}, SLOW)

		expect(
			within(heading.parentElement as HTMLElement).getByText(/3 cartas/i),
		).toBeInTheDocument()
	})
})
