import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse, http } from 'msw'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import SetsPage from '@/pages/SetsPage'
import { SETS_URL, setsFixture } from '@/test/mocks/fixtures/sets'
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

// Mesmo mock do Link usado nos outros testes: evita montar um RouterProvider.
vi.mock('@tanstack/react-router', () => ({
	Link: ({ to, params, children }: any) => (
		<a href={params ? to.replace('$id', params.id) : to}>{children}</a>
	),
}))

const CARDINFO_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'

// Liga o estado à página como a rota faria com a URL
const Harness = () => {
	const [name, setName] = useState<string | undefined>()
	return <SetsPage selectedName={name} onSelectSet={setName} />
}

const tile = (name: string | RegExp) => screen.findByRole('button', { name })

describe('SetsPage', () => {
	it('should list the recent released sets as tiles, newest first', async () => {
		renderWithClient(<Harness />)

		const list = await screen.findByRole('list', {
			name: 'Todas as coleções',
		})
		const tiles = within(list).getAllByRole('button')

		expect(tiles.map((t) => t.textContent)).toEqual([
			expect.stringContaining('Tins & Boxes: Test'),
			expect.stringContaining('Fresh Booster'),
			expect.stringContaining('Duelist Pack: Test'),
			expect.stringContaining('Legendary Collection'),
			expect.stringContaining('Starter Deck'),
		])
		expect(screen.queryByText(/Future Booster/)).not.toBeInTheDocument()
		expect(screen.queryByText(/Undated Promo/)).not.toBeInTheDocument()
	})

	it('should not cap the list at 12: "all years" starts with a batch of 24', async () => {
		server.use(
			http.get(SETS_URL, () =>
				HttpResponse.json(
					Array.from({ length: 40 }, (_, index) => ({
						set_name: `Coleção ${index + 1}`,
						set_code: `C${index + 1}`,
						num_of_cards: 10,
						tcg_date: '2020-01-01',
					})),
				),
			),
		)
		renderWithClient(<Harness />)

		const list = await screen.findByRole('list', { name: 'Todas as coleções' })

		expect(within(list).getAllByRole('button')).toHaveLength(24)
	})

	it('should filter the tiles by the chosen year', async () => {
		const user = userEvent.setup()
		renderWithClient(<Harness />)

		await screen.findByRole('list', { name: 'Todas as coleções' })
		await chooseOption(user, 'Ano de lançamento', '2020')

		expect(
			screen.getByRole('heading', { name: 'Coleções de 2020' }),
		).toBeInTheDocument()
		const list = screen.getByRole('list', { name: 'Coleções de 2020' })
		const tiles = within(list).getAllByRole('button')
		expect(tiles).toHaveLength(1)
		expect(tiles[0]).toHaveTextContent('Duelist Pack: Test')
	})

	it('should open a set from a tile and show its cards', async () => {
		const user = userEvent.setup()
		renderWithClient(<Harness />)

		await user.click(await tile(/Legendary Collection/))

		expect(
			await screen.findByRole('heading', { name: 'Legendary Collection' }),
		).toBeInTheDocument()
		expect(await screen.findByText('Carta de Teste 1')).toBeInTheDocument()
		expect(
			screen.queryByRole('list', { name: 'Todas as coleções' }),
		).not.toBeInTheDocument()
		expect(
			screen.queryByRole('combobox', { name: 'Ano de lançamento' }),
		).not.toBeInTheDocument()
	})

	it('should open a set from the search box, including undated ones', async () => {
		const user = userEvent.setup()
		renderWithClient(<Harness />)

		await user.click(
			await screen.findByRole('combobox', { name: 'Buscar coleção' }),
		)
		await user.type(
			await screen.findByPlaceholderText('Nome ou código da coleção'),
			'Undated',
		)
		await user.click(
			await screen.findByRole('option', { name: /Undated Promo/ }),
		)

		expect(
			await screen.findByRole('heading', { name: 'Undated Promo' }),
		).toBeInTheDocument()
	})

	it('should send the exact set name to the API', async () => {
		const searches: URLSearchParams[] = []
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				searches.push(new URL(request.url).searchParams)
				return HttpResponse.json({ data: [] })
			}),
		)
		const user = userEvent.setup()
		renderWithClient(<Harness />)

		await user.click(await tile(/Tins & Boxes: Test/))

		await waitFor(() =>
			expect(searches.map((s) => s.get('cardset'))).toContain(
				'Tins & Boxes: Test',
			),
		)
	})

	it('should say the set was not found for an unknown name', async () => {
		const user = userEvent.setup()
		const onSelectSet = vi.fn()
		renderWithClient(<SetsPage selectedName='Nope' onSelectSet={onSelectSet} />)

		expect(
			await screen.findByText('Coleção não encontrada'),
		).toBeInTheDocument()
		await user.click(screen.getByRole('button', { name: 'Ver coleções' }))

		expect(onSelectSet).toHaveBeenCalledWith(undefined)
	})

	it('should show the skeleton, not "not found", while the list loads', async () => {
		server.use(
			http.get(SETS_URL, async () => {
				await delay(100)
				return HttpResponse.json(setsFixture)
			}),
		)
		renderWithClient(
			<SetsPage selectedName='Legendary Collection' onSelectSet={vi.fn()} />,
		)

		expect(screen.getByLabelText('Carregando coleções')).toBeInTheDocument()
		expect(screen.queryByText('Coleção não encontrada')).not.toBeInTheDocument()
		expect(
			await screen.findByRole('heading', { name: 'Legendary Collection' }),
		).toBeInTheDocument()
	})

	describe('filtros e ordenação dentro de uma coleção', () => {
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

		it('should show the filter bar only inside a set, not on the list of sets', async () => {
			const user = userEvent.setup()
			renderWithClient(<Harness />)

			await screen.findByRole('list', { name: 'Todas as coleções' })
			expect(
				screen.queryByRole('combobox', { name: 'Tipo' }),
			).not.toBeInTheDocument()

			await user.click(await tile(/Legendary Collection/))

			for (const name of ['Tipo', 'Atributo', 'Raça', 'Nível', 'Ordenar por']) {
				expect(
					await screen.findByRole('combobox', { name }),
				).toBeInTheDocument()
			}
		})

		it('should lay out the name, then the filters, then the sort, then "Trocar coleção", in one header', async () => {
			const user = userEvent.setup()
			renderWithClient(<Harness />)
			await user.click(await tile(/Legendary Collection/))

			const title = await screen.findByRole('heading', {
				name: 'Legendary Collection',
			})
			const type = screen.getByRole('combobox', { name: 'Tipo' })
			const sort = screen.getByRole('combobox', { name: 'Ordenar por' })
			const change = screen.getByRole('button', { name: 'Trocar coleção' })
			const follows = (a: HTMLElement, b: HTMLElement) =>
				Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

			expect(title.closest('header')).toContainElement(type)
			expect(title.closest('header')).toContainElement(sort)
			expect(follows(title, type)).toBe(true)
			expect(follows(type, sort)).toBe(true)
			expect(follows(sort, change)).toBe(true)
		})

		it('should send the chosen filters together with the set name', async () => {
			const searches = recordRequests()
			const user = userEvent.setup()
			renderWithClient(<Harness />)
			await user.click(await tile(/Legendary Collection/))
			await waitFor(() => expect(searches.length).toBeGreaterThan(0))

			await chooseOption(user, 'Atributo', 'WATER')

			await waitFor(() =>
				expect(searches.at(-1)?.get('attribute')).toBe('WATER'),
			)
			expect(searches.at(-1)?.get('cardset')).toBe('Legendary Collection')
			expect(searches.at(-1)?.get('offset')).toBe('0')
		})

		it('should sort the set on the server and invert the direction', async () => {
			const searches = recordRequests()
			const user = userEvent.setup()
			renderWithClient(<Harness />)
			await user.click(await tile(/Legendary Collection/))
			await waitFor(() => expect(searches.length).toBeGreaterThan(0))

			await chooseOption(user, 'Ordenar por', 'ATK')
			await waitFor(() => expect(searches.at(-1)?.get('sort')).toBe('atk'))
			expect(searches.at(-1)?.get('sortorder')).toBe('desc')
			expect(searches.at(-1)?.get('atk')).toBe('gte0')
			expect(searches.at(-1)?.get('cardset')).toBe('Legendary Collection')

			await user.click(
				screen.getByRole('button', {
					name: 'Inverter a ordem (Maior → menor)',
				}),
			)

			await waitFor(() => expect(searches.at(-1)?.get('sortorder')).toBe('asc'))
			expect(searches.at(-1)?.get('cardset')).toBe('Legendary Collection')
		})

		it('should keep the set when the filters are cleared', async () => {
			const searches = recordRequests()
			const user = userEvent.setup()
			renderWithClient(<Harness />)
			await user.click(await tile(/Legendary Collection/))
			await chooseOption(user, 'Atributo', 'WATER')
			await waitFor(() =>
				expect(searches.at(-1)?.get('attribute')).toBe('WATER'),
			)

			await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

			expect(
				screen.getByRole('combobox', { name: 'Atributo' }),
			).toHaveTextContent(/^Atributo$/)
			expect(
				screen.getByRole('heading', { name: 'Legendary Collection' }),
			).toBeInTheDocument()
		})

		it('should start the next set with no filters and no sort', async () => {
			const searches = recordRequests()
			const user = userEvent.setup()
			renderWithClient(<Harness />)
			await user.click(await tile(/Legendary Collection/))
			await chooseOption(user, 'Atributo', 'WATER')
			await chooseOption(user, 'Ordenar por', 'ATK')
			await waitFor(() => expect(searches.at(-1)?.get('sort')).toBe('atk'))

			// troca direto pela busca, sem passar pela lista de coleções
			await user.click(screen.getByRole('combobox', { name: 'Buscar coleção' }))
			await user.type(
				await screen.findByPlaceholderText('Nome ou código da coleção'),
				'Fresh',
			)
			await user.click(
				await screen.findByRole('option', { name: /Fresh Booster/ }),
			)

			await waitFor(() =>
				expect(searches.at(-1)?.get('cardset')).toBe('Fresh Booster'),
			)
			expect(searches.at(-1)?.has('attribute')).toBe(false)
			expect(searches.at(-1)?.has('sort')).toBe(false)
			expect(
				screen.getByRole('combobox', { name: 'Atributo' }),
			).toHaveTextContent(/^Atributo$/)
			expect(
				screen.getByRole('combobox', { name: 'Ordenar por' }),
			).toHaveTextContent(/^Ordenar$/)
			expect(
				screen.queryByRole('button', { name: /Inverter a ordem/ }),
			).not.toBeInTheDocument()
		})

		it('should start with no filters when a set is opened again after leaving it', async () => {
			const user = userEvent.setup()
			renderWithClient(<Harness />)
			await user.click(await tile(/Legendary Collection/))
			await chooseOption(user, 'Atributo', 'WATER')
			await user.click(
				await screen.findByRole('button', { name: 'Trocar coleção' }),
			)

			await user.click(await tile(/Legendary Collection/))

			expect(
				await screen.findByRole('combobox', { name: 'Atributo' }),
			).toHaveTextContent(/^Atributo$/)
		})

		it('should not show the filter bar for a set that does not exist', async () => {
			const Unknown = () => (
				<SetsPage selectedName='Não existe' onSelectSet={vi.fn()} />
			)
			renderWithClient(<Unknown />)

			await screen.findByText('Coleção não encontrada')

			expect(
				screen.queryByRole('combobox', { name: 'Tipo' }),
			).not.toBeInTheDocument()
		})
	})

	it('should keep the chosen year after leaving a set', async () => {
		const user = userEvent.setup()
		renderWithClient(<Harness />)

		await screen.findByRole('list', { name: 'Todas as coleções' })
		await chooseOption(user, 'Ano de lançamento', '2020')
		await user.click(await tile(/Duelist Pack: Test/))
		await user.click(
			await screen.findByRole('button', { name: 'Trocar coleção' }),
		)

		expect(
			await screen.findByRole('combobox', { name: 'Ano de lançamento' }),
		).toHaveTextContent('2020')
	})

	it('should show the empty state for a set with no cards', async () => {
		server.use(
			http.get(CARDINFO_URL, () =>
				HttpResponse.json(
					{ error: 'No card matching your query was found in the database.' },
					{ status: 400 },
				),
			),
		)
		const user = userEvent.setup()
		renderWithClient(<Harness />)

		await user.click(await tile(/Legendary Collection/))

		expect(
			await screen.findByText('Nenhuma carta encontrada.'),
		).toBeInTheDocument()
		expect(
			screen.queryByRole('button', { name: /tentar novamente/i }),
		).not.toBeInTheDocument()
	})

	it('should scroll the page container to the top when a set is opened', async () => {
		const user = userEvent.setup()
		// O app rola dentro do <main> do layout, não na janela
		const { container } = renderWithClient(
			<main>
				<Harness />
			</main>,
		)
		const scrollTo = vi.fn()
		container.querySelector('main')!.scrollTo = scrollTo

		await user.click(await tile(/Legendary Collection/))

		await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 0 }))
	})

	it('should show an error with retry when the list fails', async () => {
		server.use(
			http.get(SETS_URL, () => new HttpResponse(null, { status: 500 })),
		)
		renderWithClient(<Harness />)

		expect(
			await screen.findByRole('button', { name: /tentar novamente/i }),
		).toBeInTheDocument()
	})
})
