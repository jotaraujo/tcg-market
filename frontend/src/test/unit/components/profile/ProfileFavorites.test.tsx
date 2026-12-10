import { screen, within } from '@testing-library/react'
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

const CARD_API = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'
const EXCHANGE_API = 'https://api.frankfurter.dev/v1/latest?from=USD&to=BRL'

// Preço de teste da carta `id`: 1 + (id % 10) * 0,75 (ver makeCard). Câmbio: 5,6637.
// ids 30, 5 e 12 => 1,00 + 4,75 + 2,50 = US$ 8,25 => R$ 46,73.
// ids 1, 2 e 4 a 9 => 39,50 => R$ 223,72. O id 3 fica de fora de propósito: no
// fixture ele é a "Carta Sem Preço", que não tem nome "Carta de Teste".

beforeEach(() => {
	resetSupabaseMock()
	resetAuth()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf('u1', 'ana@exemplo.com') },
		error: null,
	})
})

const previewLinks = () =>
	screen
		.getAllByRole('link', { name: /Carta de Teste/ })
		.map((link) => link.getAttribute('href'))

describe('ProfileFavorites (na página de perfil)', () => {
	it('should keep the newest-first order even when the card API answers in another order', async () => {
		favoritesMock.seed(['30', '5', '12'])
		// A API real não garante a ordem das cartas: aqui ela responde em ordem crescente de id.
		server.use(
			http.get(CARD_API, ({ request }) => {
				const wanted = new URL(request.url).searchParams.get('id')?.split(',')
				const data = cardsFixture
					.filter((card) => wanted?.includes(String(card.id)))
					.sort((a, b) => a.id - b.id)
				return HttpResponse.json({ data })
			}),
		)
		renderApp('/profile')

		await screen.findByText(nameOf(30), {}, SLOW)

		expect(previewLinks()).toEqual([
			expect.stringContaining('/card/30'),
			expect.stringContaining('/card/5'),
			expect.stringContaining('/card/12'),
		])
	})

	it('should show the estimated value and the latest favorites, newest first', async () => {
		favoritesMock.seed(['30', '5', '12'])
		renderApp('/profile')

		expect(await screen.findByText(nameOf(30), {}, SLOW)).toBeInTheDocument()

		expect(screen.getByText(/R\$\s*46,73/)).toBeInTheDocument()
		expect(screen.getByText(/3 cartas/)).toBeInTheDocument()
		expect(previewLinks()).toEqual([
			expect.stringContaining('/card/30'),
			expect.stringContaining('/card/5'),
			expect.stringContaining('/card/12'),
		])
	})

	it('should list every favorite, not only the latest few, and count the value of all of them', async () => {
		favoritesMock.seed(['1', '2', '4', '5', '6', '7', '8', '9'])
		renderApp('/profile')

		await screen.findByText(nameOf(1), {}, SLOW)

		expect(previewLinks()).toHaveLength(8)
		expect(screen.getByText(nameOf(8))).toBeInTheDocument()
		expect(screen.getByText(nameOf(9))).toBeInTheDocument()
		expect(screen.getByText(/R\$\s*223,72/)).toBeInTheDocument()
		expect(screen.getByText(/8 cartas/)).toBeInTheDocument()
	})

	// Desde `lg` o perfil cabe na tela e só esta lista rola: ela não tem altura própria
	// (`h-0 grow`), ocupa o que sobra da coluna e rola por dentro (`overflow-y-auto`).
	it('should scroll the favorites on their own from lg up, and flow with the page below that', async () => {
		favoritesMock.seed(['5', '6'])
		renderApp('/profile')
		await screen.findByText(nameOf(5), {}, SLOW)

		const section = screen.getByRole('region', { name: 'Favoritos' })
		const scroller = section.querySelector('ul')?.parentElement
		expect(scroller).toHaveClass('lg:h-0', 'lg:grow', 'lg:overflow-y-auto')
		expect(scroller?.className).not.toMatch(/(^|\s)overflow-y-auto/)
		// A área tem a altura de uma carta inteira, para ela não aparecer cortada; e sem barra.
		expect(scroller).toHaveClass('lg:min-h-[25rem]', 'scrollbar-hide')
	})

	// Celular/tablet: as cartas ficam lado a lado numa fileira que rola na horizontal até a
	// última favorita (parando sempre numa carta inteira); desde `lg` viram grade de 4 colunas.
	it('should lay the favorites out as a horizontal row below lg and as a 4-column grid from lg up', async () => {
		favoritesMock.seed(['5', '6', '7'])
		renderApp('/profile')
		await screen.findByText(nameOf(5), {}, SLOW)

		const list = screen
			.getByRole('region', { name: 'Favoritos' })
			.querySelector('ul')
		expect(list).toHaveClass(
			'flex',
			'overflow-x-auto',
			'snap-x',
			'scrollbar-hide',
		)
		expect(list).toHaveClass('lg:grid', 'lg:grid-cols-4', 'lg:overflow-visible')
		for (const tile of list?.querySelectorAll('li') ?? []) {
			expect(tile).toHaveClass('w-44', 'shrink-0', 'snap-start', 'lg:w-auto')
		}
	})

	it('should show an empty state, and no value, when there are no favorites', async () => {
		renderApp('/profile')

		expect(
			await screen.findByText(/nenhuma carta favoritada/i, {}, SLOW),
		).toBeInTheDocument()
		expect(
			screen.getByRole('link', { name: /explorar o marketplace/i }),
		).toHaveAttribute('href', '/marketplace')
		expect(screen.queryByText(/valor estimado/i)).not.toBeInTheDocument()
		expect(screen.queryByText(/últimos favoritos/i)).not.toBeInTheDocument()
	})

	it('should not break when one id is unknown to the card API', async () => {
		favoritesMock.seed(['5', '999', '12'])
		renderApp('/profile')

		expect(await screen.findByText(nameOf(5), {}, SLOW)).toBeInTheDocument()
		expect(screen.getByText(/2 cartas/)).toBeInTheDocument()
		expect(previewLinks()).toHaveLength(2)
	})

	it('should say so when the card API does not know any of the favorite ids', async () => {
		favoritesMock.seed(['999'])
		renderApp('/profile')

		expect(
			await screen.findByText(
				/não encontramos os dados das suas cartas/i,
				{},
				SLOW,
			),
		).toBeInTheDocument()
		expect(screen.queryByText(/valor estimado/i)).not.toBeInTheDocument()
	})

	it('should show a loading placeholder while the favorites load', async () => {
		favoritesMock.seed(['5'])
		renderApp('/profile')

		expect(await screen.findByLabelText(/carregando favoritos/i)).toBeVisible()
		expect(await screen.findByText(nameOf(5), {}, SLOW)).toBeInTheDocument()
		expect(screen.queryByLabelText(/carregando favoritos/i)).toBeNull()
	})

	it('should offer a retry when the favorites list fails to load, keeping the identity', async () => {
		server.use(
			http.get(
				'*/api/favorites',
				() => new HttpResponse(null, { status: 500 }),
			),
		)
		renderApp('/profile')

		expect(
			await screen.findByText(
				/não foi possível carregar seus favoritos/i,
				{},
				SLOW,
			),
		).toBeInTheDocument()
		expect(screen.getByRole('button', { name: /^sair$/i })).toBeInTheDocument()
	})

	it('should offer a retry when the card API fails, and recover', async () => {
		const user = userEvent.setup()
		favoritesMock.seed(['5'])
		server.use(
			http.get(CARD_API, () => new HttpResponse(null, { status: 500 }), {
				once: true,
			}),
		)
		renderApp('/profile')

		const retry = await screen.findByRole(
			'button',
			{ name: /tentar novamente/i },
			SLOW,
		)
		await user.click(retry)

		expect(await screen.findByText(nameOf(5), {}, SLOW)).toBeInTheDocument()
	})

	it('should wait for the exchange rate instead of switching currency in front of the user', async () => {
		favoritesMock.seed(['5'])
		server.use(
			http.get(EXCHANGE_API, async () => {
				await delay(300)
				return HttpResponse.json({ amount: 1, base: 'USD', rates: { BRL: 5 } })
			}),
		)
		renderApp('/profile')

		// Antes do câmbio: só o placeholder, nenhum valor em dólar piscando.
		expect(await screen.findByLabelText(/carregando favoritos/i)).toBeVisible()
		expect(screen.queryByText(/\$4\.75/)).not.toBeInTheDocument()

		// 4,75 * 5 = 23,75
		// O cartão da prévia também custa R$ 23,75: o total é o do bloco de valor.
		const value = within(
			await screen.findByLabelText('Valor dos favoritos', {}, SLOW),
		)
		expect(value.getByText(/R\$\s*23,75/)).toBeInTheDocument()
	}, 15000)

	it('should fall back to dollars when the exchange rate fails', async () => {
		favoritesMock.seed(['5'])
		server.use(
			http.get(EXCHANGE_API, () => new HttpResponse(null, { status: 500 })),
		)
		renderApp('/profile')

		// O câmbio tenta de novo 2 vezes antes de desistir (~3 s).
		expect(
			await screen.findByText(/valor estimado/i, {}, { timeout: 10000 }),
		).toBeInTheDocument()
		// O cartão da prévia também mostra $4.75: o do valor total é o do bloco de valor.
		const value = within(screen.getByLabelText('Valor dos favoritos'))
		expect(value.getByText('$4.75')).toBeInTheDocument()
		expect(value.queryByText(/R\$/)).not.toBeInTheDocument()
	}, 15000)
})
