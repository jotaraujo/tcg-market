import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

		expect(await screen.findByText('Limitada')).toBeInTheDocument()
		expect(screen.queryByText('Proibida')).not.toBeInTheDocument()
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
})
