import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { useBanlistCards } from '@/hooks/useBanlistCards'
import { makeCard } from '@/test/mocks/fixtures/cards'
import { server } from '@/test/mocks/server'

const CARDINFO_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'

const wrapper = ({ children }: { children: ReactNode }) => (
	<QueryClientProvider
		client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
	>
		{children}
	</QueryClientProvider>
)

const forbidden = makeCard(1, {
	name: 'A',
	banlist_info: { ban_tcg: 'Forbidden' },
})
const limited = makeCard(2, { name: 'B', banlist_info: { ban_tcg: 'Limited' } })
const semi = makeCard(3, {
	name: 'C',
	banlist_info: { ban_tcg: 'Semi-Limited' },
})

// Responde sempre as 3 cartas e guarda a query de cada chamada.
const serve = () => {
	const calls: URLSearchParams[] = []
	server.use(
		http.get(CARDINFO_URL, ({ request }) => {
			calls.push(new URL(request.url).searchParams)
			return HttpResponse.json({ data: [forbidden, limited, semi] })
		}),
	)
	return calls
}

const names = (data?: { name: string }[]) => data?.map((card) => card.name)

describe('useBanlistCards', () => {
	it('should load the whole banlist of the format in one call', async () => {
		const calls = serve()

		const { result } = renderHook(
			() => useBanlistCards({ format: 'tcg', filters: {} }),
			{ wrapper },
		)

		await waitFor(() =>
			expect(names(result.current.data)).toEqual(['A', 'B', 'C']),
		)
		expect(calls).toHaveLength(1)
		expect(calls[0].get('banlist')).toBe('tcg')
		expect(calls[0].has('num')).toBe(false)
	})

	it('should ask for name order by default', async () => {
		const calls = serve()

		renderHook(() => useBanlistCards({ format: 'tcg', filters: {} }), {
			wrapper,
		})

		await waitFor(() => expect(calls).toHaveLength(1))
		expect(calls[0].get('sort')).toBe('name')
	})

	it('should keep only the chosen status, WITHOUT sending it to the API', async () => {
		const calls = serve()

		const { result } = renderHook(
			() => useBanlistCards({ format: 'tcg', filters: {}, status: 'Limited' }),
			{ wrapper },
		)

		await waitFor(() => expect(names(result.current.data)).toEqual(['B']))
		expect([...calls[0].keys()].sort()).toEqual(['banlist', 'sort'])
	})

	it('should sort by ban level and ask the API for name order as the tie-break', async () => {
		const calls = serve()

		const { result } = renderHook(
			() => useBanlistCards({ format: 'tcg', filters: {}, banOrder: 'asc' }),
			{ wrapper },
		)

		await waitFor(() =>
			expect(names(result.current.data)).toEqual(['C', 'B', 'A']),
		)
		expect(calls[0].get('sort')).toBe('name')
		expect(calls[0].has('sortorder')).toBe(false)
	})

	it('should sort from the most to the least restricted in "desc"', async () => {
		serve()

		const { result } = renderHook(
			() => useBanlistCards({ format: 'tcg', filters: {}, banOrder: 'desc' }),
			{ wrapper },
		)

		await waitFor(() =>
			expect(names(result.current.data)).toEqual(['A', 'B', 'C']),
		)
	})

	it('should pass the other filters and the API sort straight to the API', async () => {
		const calls = serve()

		renderHook(
			() =>
				useBanlistCards({
					format: 'ocg',
					filters: { attribute: 'DARK', fname: 'dragon', sort: 'atk' },
				}),
			{ wrapper },
		)

		await waitFor(() => expect(calls).toHaveLength(1))
		expect(calls[0].get('banlist')).toBe('ocg')
		expect(calls[0].get('attribute')).toBe('DARK')
		expect(calls[0].get('fname')).toBe('dragon')
		expect(calls[0].get('sort')).toBe('atk')
	})

	it('should send the direction of the API sort as sortorder', async () => {
		const calls = serve()

		renderHook(
			() =>
				useBanlistCards({
					format: 'tcg',
					filters: { sort: 'atk', sortorder: 'desc' },
				}),
			{ wrapper },
		)

		await waitFor(() => expect(calls).toHaveLength(1))
		expect(calls[0].get('sort')).toBe('atk')
		expect(calls[0].get('sortorder')).toBe('desc')
	})

	it('should not send any direction to the API when sorting by ban level', async () => {
		const calls = serve()

		renderHook(
			() =>
				useBanlistCards({
					format: 'tcg',
					// resto de uma ordenação normal que a tela já teria limpado
					filters: { sort: 'atk', sortorder: 'desc' },
					banOrder: 'asc',
				}),
			{ wrapper },
		)

		await waitFor(() => expect(calls).toHaveLength(1))
		expect(calls[0].get('sort')).toBe('name')
		expect(calls[0].has('sortorder')).toBe(false)
	})

	it('should NOT call the API again when only the status or the ban sort changes', async () => {
		const calls = serve()

		const { result, rerender } = renderHook(
			(props: Parameters<typeof useBanlistCards>[0]) => useBanlistCards(props),
			{ wrapper, initialProps: { format: 'tcg', filters: {} } },
		)
		await waitFor(() =>
			expect(names(result.current.data)).toEqual(['A', 'B', 'C']),
		)

		rerender({ format: 'tcg', filters: {}, banOrder: 'asc' })
		await waitFor(() =>
			expect(names(result.current.data)).toEqual(['C', 'B', 'A']),
		)
		rerender({
			format: 'tcg',
			filters: {},
			banOrder: 'asc',
			status: 'Forbidden',
		})
		await waitFor(() => expect(names(result.current.data)).toEqual(['A']))
		rerender({ format: 'tcg', filters: {}, banOrder: 'desc' })
		await waitFor(() =>
			expect(names(result.current.data)).toEqual(['A', 'B', 'C']),
		)

		expect(calls).toHaveLength(1)
	})
})
