import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MarketplacePage from '@/pages/MarketplacePage'
import { useSearchTermStore } from '@/stores/useSearchTermStore'
import { server } from '@/test/mocks/server'
import { chooseOption, renderWithClient } from '@/test/utils'

// O coração tem testes próprios (FavoriteButton e CardGridFavorites) e precisa do roteador
// de verdade; aqui o roteador é um mock, então o botão sai de cena.
vi.mock('@/components/favorites/FavoriteButton', () => ({
	default: () => null,
}))

// O jsdom não tem IntersectionObserver e a paginação não é o foco aqui.
vi.mock('@/hooks/useIntersectionObserver', () => ({
	useIntersectionObserver: vi.fn(() => vi.fn()),
}))

// Mesmo mock do Link usado no CardGrid.test: evita montar um RouterProvider.
vi.mock('@tanstack/react-router', () => ({
	Link: ({ to, params, children }: any) => (
		<a href={params ? to.replace('$id', params.id) : to}>{children}</a>
	),
}))

const CARDINFO_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'

// Guarda a query string de cada chamada ao YGOPRODECK, na ordem. Sem `body`,
// cai no handler padrão (caminho feliz com as fixtures).
const recordRequests = () => {
	const searches: URLSearchParams[] = []
	server.use(
		http.get(CARDINFO_URL, ({ request }) => {
			searches.push(new URL(request.url).searchParams)
			return HttpResponse.json({ data: [] })
		}),
	)
	return searches
}

const lastSearch = (searches: URLSearchParams[]) => searches.at(-1)

describe('MarketplacePage', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
		useSearchTermStore.setState({ term: '' })
	})

	it('should show the page title above the filters', () => {
		renderWithClient(<MarketplacePage />)

		expect(
			screen.getByRole('heading', { level: 1, name: 'Mercado' }),
		).toBeInTheDocument()
	})

	it('should render the filter bar above the grid', async () => {
		renderWithClient(<MarketplacePage />)

		expect(screen.getByRole('combobox', { name: 'Tipo' })).toBeInTheDocument()
		expect(await screen.findByText('Carta de Teste 1')).toBeInTheDocument()
	})

	it('should send the chosen filters to the API', async () => {
		const searches = recordRequests()
		renderWithClient(<MarketplacePage />)
		await waitFor(() => expect(searches.length).toBeGreaterThan(0))

		await chooseOption(user, 'Atributo', 'WATER')

		await waitFor(() =>
			expect(lastSearch(searches)?.get('attribute')).toBe('WATER'),
		)
		// a paginação continua valendo junto com os filtros
		expect(lastSearch(searches)?.get('offset')).toBe('0')
	})

	it('should sort on the server and invert the direction from the pill button', async () => {
		const searches = recordRequests()
		renderWithClient(<MarketplacePage />)
		await waitFor(() => expect(searches.length).toBeGreaterThan(0))

		await chooseOption(user, 'Ordenar por', 'Nome')
		await waitFor(() => expect(lastSearch(searches)?.get('sort')).toBe('name'))
		expect(lastSearch(searches)?.get('sortorder')).toBe('asc')

		await user.click(
			screen.getByRole('button', { name: 'Inverter a ordem (A → Z)' }),
		)

		await waitFor(() =>
			expect(lastSearch(searches)?.get('sortorder')).toBe('desc'),
		)
		expect(lastSearch(searches)?.get('sort')).toBe('name')
		// ordenar de novo recomeça do topo da lista
		expect(lastSearch(searches)?.get('offset')).toBe('0')
	})

	it('should leave out Spells, Traps and cards without the field when sorting by stats', async () => {
		const searches = recordRequests()
		renderWithClient(<MarketplacePage />)
		await waitFor(() => expect(searches.length).toBeGreaterThan(0))

		await chooseOption(user, 'Ordenar por', 'ATK')
		await waitFor(() => expect(lastSearch(searches)?.get('atk')).toBe('gte0'))

		await chooseOption(user, 'Ordenar por', 'DEF')
		await waitFor(() => expect(lastSearch(searches)?.get('def')).toBe('gte0'))
		expect(lastSearch(searches)?.has('atk')).toBe(false)

		await chooseOption(user, 'Ordenar por', 'Nível')
		await waitFor(() => expect(lastSearch(searches)?.get('level')).toBe('gte1'))

		await chooseOption(user, 'Ordenar por', 'Nome')
		await waitFor(() => expect(lastSearch(searches)?.get('sort')).toBe('name'))
		expect(lastSearch(searches)?.has('level')).toBe(false)
	})

	it('should not restrict a Spell Card list sorted by ATK (it would come back empty)', async () => {
		const searches = recordRequests()
		renderWithClient(<MarketplacePage />)
		await waitFor(() => expect(searches.length).toBeGreaterThan(0))
		await chooseOption(user, 'Tipo', 'Spell Card')

		await chooseOption(user, 'Ordenar por', 'ATK')

		await waitFor(() => expect(lastSearch(searches)?.get('sort')).toBe('atk'))
		expect(lastSearch(searches)?.get('type')).toBe('Spell Card')
		expect(lastSearch(searches)?.has('atk')).toBe(false)
	})

	it('should keep the sort and its direction when the filters are cleared', async () => {
		recordRequests()
		renderWithClient(<MarketplacePage />)
		await chooseOption(user, 'Ordenar por', 'ATK')
		await chooseOption(user, 'Atributo', 'WATER')

		await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

		expect(
			screen.getByRole('combobox', { name: 'Atributo' }),
		).toHaveTextContent(/^Atributo$/)
		expect(
			screen.getByRole('combobox', { name: 'Ordenar por' }),
		).toHaveTextContent('Ordenar: ATK')
		expect(
			screen.getByRole('button', { name: 'Inverter a ordem (Maior → menor)' }),
		).toBeInTheDocument()
	})

	it('should combine the filters with the search term', async () => {
		useSearchTermStore.setState({ term: 'dark' })
		const searches = recordRequests()
		renderWithClient(<MarketplacePage />)

		await chooseOption(user, 'Nível', '4')

		await waitFor(() => {
			const search = lastSearch(searches)
			expect(search?.get('fname')).toBe('dark')
			expect(search?.get('level')).toBe('4')
		})
	})

	it('should show the empty state, not the error, when the filters match no card', async () => {
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				const params = new URL(request.url).searchParams
				if (params.get('attribute') === 'WATER') {
					return HttpResponse.json(
						{ error: 'No card matching your query was found in the database.' },
						{ status: 400 },
					)
				}
				return HttpResponse.json({ data: [] })
			}),
		)
		renderWithClient(<MarketplacePage />)

		await chooseOption(user, 'Atributo', 'WATER')

		expect(
			await screen.findByText('Nenhuma carta encontrada.'),
		).toBeInTheDocument()
		expect(screen.queryByText('Tentar Novamente')).not.toBeInTheDocument()
	})

	it('should reset the filters and reuse the cached unfiltered list when cleared', async () => {
		const searches = recordRequests()
		renderWithClient(<MarketplacePage />)
		await waitFor(() => expect(searches.length).toBe(1))

		await chooseOption(user, 'Atributo', 'WATER')
		await waitFor(() => expect(searches.length).toBe(2))

		await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

		expect(
			screen.getByRole('combobox', { name: 'Atributo' }),
		).toHaveTextContent(/^Atributo$/)
		// A consulta sem filtros já está no cache (staleTime de 1 dia): voltar a
		// ela não faz uma nova requisição.
		await new Promise((resolve) => setTimeout(resolve, 100))
		expect(searches).toHaveLength(2)
	})
})
