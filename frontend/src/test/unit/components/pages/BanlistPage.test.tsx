import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import type { BanFormat } from '@/lib/banlist'
import BanlistPage from '@/pages/BanlistPage'
import { useSearchTermStore } from '@/stores/useSearchTermStore'
import { makeCard } from '@/test/mocks/fixtures/cards'
import { server } from '@/test/mocks/server'
import { chooseOption, renderWithClient } from '@/test/utils'

// O coração tem testes próprios; aqui o roteador é um mock, então o botão sai de cena.
vi.mock('@/components/favorites/FavoriteButton', () => ({
	default: () => null,
}))

// O jsdom não tem IntersectionObserver e a paginação não é o foco aqui.
vi.mock('@/hooks/useIntersectionObserver', () => ({
	useIntersectionObserver: vi.fn(() => vi.fn()),
}))

vi.mock('@tanstack/react-router', () => ({
	Link: ({ to, params, children }: any) => (
		<a href={params ? to.replace('$id', params.id) : to}>{children}</a>
	),
}))

// Liga o estado à página como a rota faria com a URL
const Harness = ({ initial = 'tcg' }: { initial?: BanFormat }) => {
	const [format, setFormat] = useState<BanFormat>(initial)
	return <BanlistPage format={format} onChangeFormat={setFormat} />
}

const CARDINFO_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'

// Guarda a query string de cada chamada e responde com as cartas dadas.
const recordRequests = (cards = [] as ReturnType<typeof makeCard>[]) => {
	const searches: URLSearchParams[] = []
	server.use(
		http.get(CARDINFO_URL, ({ request }) => {
			searches.push(new URL(request.url).searchParams)
			if (cards.length === 0) {
				return HttpResponse.json(
					{ error: 'No card matching your query was found in the database.' },
					{ status: 400 },
				)
			}
			return HttpResponse.json({ data: cards })
		}),
	)
	return searches
}

describe('BanlistPage', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
		useSearchTermStore.setState({ term: '' })
	})

	it('should show the page title', () => {
		renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)

		expect(
			screen.getByRole('heading', { level: 1, name: 'Banlist' }),
		).toBeInTheDocument()
	})

	it.each([
		['tcg', 'TCG', 'OCG'],
		['ocg', 'OCG', 'TCG'],
	] as const)('should mark %s as the chosen format', (format, on, off) => {
		renderWithClient(<BanlistPage format={format} onChangeFormat={vi.fn()} />)

		expect(screen.getByRole('button', { name: on })).toHaveAttribute(
			'aria-pressed',
			'true',
		)
		expect(screen.getByRole('button', { name: off })).toHaveAttribute(
			'aria-pressed',
			'false',
		)
	})

	it('should ask the API for the banlist of the chosen format', async () => {
		const searches = recordRequests()
		renderWithClient(<BanlistPage format='ocg' onChangeFormat={vi.fn()} />)

		await waitFor(() => expect(searches.at(-1)?.get('banlist')).toBe('ocg'))
	})

	it('should ask the API again when the format changes', async () => {
		const searches = recordRequests()
		renderWithClient(<Harness />)
		await waitFor(() => expect(searches.at(-1)?.get('banlist')).toBe('tcg'))

		await user.click(screen.getByRole('button', { name: 'OCG' }))

		await waitFor(() => expect(searches.at(-1)?.get('banlist')).toBe('ocg'))
	})

	it('should report the other format when its button is pressed', async () => {
		const onChangeFormat = vi.fn()
		renderWithClient(
			<BanlistPage format='tcg' onChangeFormat={onChangeFormat} />,
		)

		await user.click(screen.getByRole('button', { name: 'OCG' }))

		expect(onChangeFormat).toHaveBeenCalledExactlyOnceWith('ocg')
	})

	it('should show the status of each card in the chosen format', async () => {
		recordRequests([
			makeCard(1, {
				name: 'Pot of Greed',
				banlist_info: { ban_tcg: 'Forbidden', ban_ocg: 'Limited' },
			}),
		])
		renderWithClient(<BanlistPage format='ocg' onChangeFormat={vi.fn()} />)

		expect(
			await screen.findByRole('img', { name: 'Limitada' }),
		).toBeInTheDocument()
		expect(
			screen.queryByRole('img', { name: 'Proibida' }),
		).not.toBeInTheDocument()
	})

	it('should combine the filters with the banlist in the same request', async () => {
		const searches = recordRequests()
		renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
		await waitFor(() => expect(searches.length).toBeGreaterThan(0))

		await chooseOption(user, 'Atributo', 'DARK')

		await waitFor(() => {
			expect(searches.at(-1)?.get('banlist')).toBe('tcg')
			expect(searches.at(-1)?.get('attribute')).toBe('DARK')
		})
	})

	it('should keep the chosen filters when the format changes', async () => {
		const searches = recordRequests()
		renderWithClient(<Harness />)
		await chooseOption(user, 'Atributo', 'DARK')
		await waitFor(() => expect(searches.at(-1)?.get('attribute')).toBe('DARK'))

		await user.click(screen.getByRole('button', { name: 'OCG' }))

		await waitFor(() => {
			expect(searches.at(-1)?.get('banlist')).toBe('ocg')
			expect(searches.at(-1)?.get('attribute')).toBe('DARK')
		})
	})

	it('should apply the header search term together with the banlist', async () => {
		useSearchTermStore.setState({ term: 'dragon' })
		const searches = recordRequests()
		renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)

		await waitFor(() => {
			expect(searches.at(-1)?.get('fname')).toBe('dragon')
			expect(searches.at(-1)?.get('banlist')).toBe('tcg')
		})
	})

	it('should show the empty state when no card matches the filters', async () => {
		recordRequests()
		renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)

		expect(
			await screen.findByText('Nenhuma carta encontrada.'),
		).toBeInTheDocument()
	})

	describe('status, ordenação e lista em lotes', () => {
		const status = (
			name: string,
			ban: 'Forbidden' | 'Limited' | 'Semi-Limited',
		) =>
			makeCard(name.charCodeAt(0), {
				name,
				banlist_info: { ban_tcg: ban, ban_ocg: ban },
			})
		const three = [
			status('A Forbidden', 'Forbidden'),
			status('B Limited', 'Limited'),
			status('C Semi', 'Semi-Limited'),
		]
		const shownNames = () =>
			screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

		it('should load every card of the banlist in ONE call, with no paging', async () => {
			const searches = recordRequests(three)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)

			await screen.findByText('A Forbidden')

			expect(searches).toHaveLength(1)
			expect(searches[0].has('num')).toBe(false)
			expect(searches[0].has('offset')).toBe(false)
		})

		it('should show only the cards of the chosen status and go back with "Todas"', async () => {
			const searches = recordRequests(three)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')

			await chooseOption(user, 'Status', 'Limitada')
			expect(shownNames()).toEqual(['B Limited'])

			await chooseOption(user, 'Status', 'Proibida')
			expect(shownNames()).toEqual(['A Forbidden'])

			await chooseOption(user, 'Status', 'Todos os status')
			expect(shownNames()).toEqual(['A Forbidden', 'B Limited', 'C Semi'])
			expect(searches).toHaveLength(1)
		})

		it('should sort by ban level, most restricted first, and invert with the direction button, without a new call', async () => {
			const searches = recordRequests(three)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')

			await chooseOption(user, 'Ordenar por', 'Banimento')
			expect(shownNames()).toEqual(['A Forbidden', 'B Limited', 'C Semi'])

			await user.click(
				screen.getByRole('button', {
					name: 'Inverter a ordem (Mais restritas)',
				}),
			)
			expect(shownNames()).toEqual(['C Semi', 'B Limited', 'A Forbidden'])
			expect(
				screen.getByRole('button', {
					name: 'Inverter a ordem (Menos restritas)',
				}),
			).toBeInTheDocument()

			await user.click(
				screen.getByRole('button', {
					name: 'Inverter a ordem (Menos restritas)',
				}),
			)
			expect(shownNames()).toEqual(['A Forbidden', 'B Limited', 'C Semi'])

			// Uma única chamada serve a tudo: a ordenação de banimento é feita em memória e
			// a API só recebe o desempate por nome, sem direção.
			expect(searches).toHaveLength(1)
			expect(searches[0].get('sort')).toBe('name')
			expect(searches[0].has('sortorder')).toBe(false)
		})

		it('should let the normal sorts replace the ban sort', async () => {
			const searches = recordRequests(three)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')
			await chooseOption(user, 'Ordenar por', 'Banimento')

			await chooseOption(user, 'Ordenar por', 'ATK')

			await waitFor(() => expect(searches.at(-1)?.get('sort')).toBe('atk'))
			expect(searches.at(-1)?.get('sortorder')).toBe('desc')
			expect(
				screen.getByRole('combobox', { name: 'Ordenar por' }),
			).toHaveTextContent('Ordenar: ATK')
			expect(
				screen.getByRole('button', {
					name: 'Inverter a ordem (Maior → menor)',
				}),
			).toBeInTheDocument()
		})

		it('should ask the API for the opposite direction when the button inverts a normal sort', async () => {
			const searches = recordRequests(three)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')
			await chooseOption(user, 'Ordenar por', 'Nome')
			await waitFor(() => expect(searches.at(-1)?.get('sortorder')).toBe('asc'))

			await user.click(
				screen.getByRole('button', { name: 'Inverter a ordem (A → Z)' }),
			)

			await waitFor(() =>
				expect(searches.at(-1)?.get('sortorder')).toBe('desc'),
			)
			expect(searches.at(-1)?.get('sort')).toBe('name')
		})

		it('should leave out cards without ATK in the banlist when sorting by ATK, but not for the ban sort', async () => {
			const searches = recordRequests(three)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')
			expect(searches[0].has('atk')).toBe(false)

			await chooseOption(user, 'Ordenar por', 'ATK')
			await waitFor(() => expect(searches.at(-1)?.get('atk')).toBe('gte0'))
			expect(searches.at(-1)?.get('banlist')).toBe('tcg')

			// Banimento volta à lista por nome, já em cache e sem o corte de ATK:
			// nenhuma chamada nova, e as três cartas (inclusive sem ATK) reaparecem.
			await chooseOption(user, 'Ordenar por', 'Banimento')
			expect(searches).toHaveLength(2)
			expect(
				searches.every((search, i) => search.has('atk') === (i === 1)),
			).toBe(true)
			expect(shownNames()).toEqual(['A Forbidden', 'B Limited', 'C Semi'])
		})

		it('should drop the ban sort and its direction button with "Padrão"', async () => {
			recordRequests(three)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')
			await chooseOption(user, 'Ordenar por', 'Banimento')

			await chooseOption(user, 'Ordenar por', 'Padrão')

			expect(shownNames()).toEqual(['A Forbidden', 'B Limited', 'C Semi'])
			expect(
				screen.queryByRole('button', { name: /Inverter a ordem/ }),
			).toBeNull()
		})

		it('should combine the status filter with the ban sort', async () => {
			recordRequests([...three, status('D Limited', 'Limited')])
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')

			await chooseOption(user, 'Status', 'Limitada')
			await chooseOption(user, 'Ordenar por', 'Banimento')

			expect(shownNames()).toEqual(['B Limited', 'D Limited'])
		})

		it('should show the empty state when no card has the chosen status', async () => {
			recordRequests([status('A Forbidden', 'Forbidden')])
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
			await screen.findByText('A Forbidden')

			await chooseOption(user, 'Status', 'Semi-limitada')

			expect(screen.getByText('Nenhuma carta encontrada.')).toBeInTheDocument()
		})

		it('should show a loading placeholder, then an error with retry, then recover', async () => {
			server.use(
				http.get(CARDINFO_URL, () => new HttpResponse(null, { status: 500 }), {
					once: true,
				}),
			)
			renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)

			expect(screen.getByLabelText('Carregando cartas')).toBeInTheDocument()
			const retry = await screen.findByRole('button', {
				name: /tentar novamente/i,
			})
			recordRequests(three)
			await user.click(retry)

			expect(await screen.findByText('A Forbidden')).toBeInTheDocument()
		})

		describe('lotes de 24', () => {
			const many = [
				...Array.from({ length: 25 }, (_, i) =>
					status(`F${String(i).padStart(2, '0')}`, 'Forbidden'),
				),
				...Array.from({ length: 5 }, (_, i) => status(`L${i}`, 'Limited')),
			]
			const reachEnd = () =>
				act(() => {
					vi.mocked(useIntersectionObserver)
						.mock.calls.at(-1)?.[0]
						.onIntersect()
				})

			it('should render the first 24 cards and the rest as the list is scrolled', async () => {
				recordRequests(many)
				renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
				await screen.findByText('F00')

				expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(24)
				expect(screen.queryByText(/Fim da lista/)).not.toBeInTheDocument()

				reachEnd()

				await waitFor(() =>
					expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(30),
				)
				expect(screen.getByText('Fim da lista · 30 cartas')).toBeInTheDocument()
			})

			it('should recreate the sentinel at every batch, so the observer checks it again', async () => {
				// Sem isto, um lote que não empurra o sentinel para fora da tela deixaria o
				// scroll travado: o observer só reavalia quando o elemento observado é outro.
				recordRequests(
					Array.from({ length: 60 }, (_, i) =>
						status(`P${String(i).padStart(2, '0')}`, 'Forbidden'),
					),
				)
				renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
				await screen.findByText('P00')
				const first = screen.getByTestId('load-more-sentinel')

				reachEnd()

				await waitFor(() =>
					expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(48),
				)
				expect(screen.getByTestId('load-more-sentinel')).not.toBe(first)
			})

			it('should go back to the first batch when the status changes', async () => {
				recordRequests(many)
				renderWithClient(<BanlistPage format='tcg' onChangeFormat={vi.fn()} />)
				await screen.findByText('F00')
				reachEnd()
				await waitFor(() =>
					expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(30),
				)

				await chooseOption(user, 'Status', 'Proibida')

				// 25 cartas proibidas: com a lista reiniciada só o 1º lote (24) aparece
				expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(24)
			})
		})
	})
})
