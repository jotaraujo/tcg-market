import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import {
	fetchAllCards,
	fetchCards,
	fetchCardsByIds,
	fetchSets,
} from '@/lib/api/ygoprodeck'
import { SETS_URL, setsFixture } from '@/test/mocks/fixtures/sets'
import { server } from '@/test/mocks/server'

const CARDINFO_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'

describe('fetchCards', () => {
	it('should return an empty list when the API finds no card for the query', async () => {
		// A YGOPRODECK responde 400 (e não 200 com lista vazia) quando nenhuma
		// carta casa com os filtros, ex.: atributo WATER + tipo Spell Card.
		server.use(
			http.get(CARDINFO_URL, () =>
				HttpResponse.json(
					{
						error:
							'No card matching your query was found in the database. Please see https://db.ygoprodeck.com/api-guide/ for syntax usage.',
					},
					{ status: 400 },
				),
			),
		)

		const response = await fetchCards({
			attribute: 'WATER',
			type: 'Spell Card',
		})

		expect(response.data).toEqual([])
	})

	it('should still throw on other HTTP errors', async () => {
		server.use(
			http.get(CARDINFO_URL, () =>
				HttpResponse.json({ error: 'boom' }, { status: 500 }),
			),
		)

		await expect(fetchCards()).rejects.toThrow(/500/)
	})

	it('should still throw on a 400 that is not the "no card" answer', async () => {
		server.use(
			http.get(CARDINFO_URL, () =>
				HttpResponse.json({ error: 'Invalid parameter' }, { status: 400 }),
			),
		)

		await expect(fetchCards()).rejects.toThrow(/400/)
	})

	it('should send the filters as query params', async () => {
		let search = ''
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				search = new URL(request.url).search
				return HttpResponse.json({ data: [] })
			}),
		)

		await fetchCards({ attribute: 'WATER', level: 4, sort: 'atk' })

		expect(search).toContain('attribute=WATER')
		expect(search).toContain('level=4')
		expect(search).toContain('sort=atk')
	})

	it('should send the sort direction as sortorder', async () => {
		let params = new URLSearchParams()
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				params = new URL(request.url).searchParams
				return HttpResponse.json({ data: [] })
			}),
		)

		await fetchCards({ sort: 'atk', sortorder: 'desc' })

		expect(params.get('sort')).toBe('atk')
		expect(params.get('sortorder')).toBe('desc')
	})

	it('should leave out the cards without ATK when sorting by ATK', async () => {
		let params = new URLSearchParams()
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				params = new URL(request.url).searchParams
				return HttpResponse.json({ data: [] })
			}),
		)

		await fetchCards({ sort: 'atk', sortorder: 'asc' })

		expect(params.get('atk')).toBe('gte0')
	})

	it('should not send sortorder when no direction was chosen', async () => {
		let params = new URLSearchParams()
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				params = new URL(request.url).searchParams
				return HttpResponse.json({ data: [] })
			}),
		)

		await fetchCards({ sort: 'name' })

		expect(params.has('sortorder')).toBe(false)
	})
})

describe('fetchSets', () => {
	it('should return the sets list', async () => {
		await expect(fetchSets()).resolves.toEqual(setsFixture)
	})

	it('should throw when the API answers with an error status', async () => {
		server.use(
			http.get(SETS_URL, () => new HttpResponse(null, { status: 500 })),
		)

		await expect(fetchSets()).rejects.toThrow('Erro ao buscar coleções')
	})
})

describe('fetchCardsByIds', () => {
	// Pedidos feitos ao YGOPRODECK, na ordem. Responde vazio: serve só para contar e medir.
	const recordCalls = () => {
		const calls: string[][] = []
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				const ids = new URL(request.url).searchParams.get('id') ?? ''
				calls.push(ids.split(',').filter(Boolean))
				return HttpResponse.json({ data: [] })
			}),
		)
		return calls
	}

	it('should return the cards in the order of the ids, not the order the API answers in', async () => {
		// A API real não respeita a ordem do pedido (medido em 2026-12-09); o handler de teste
		// responde na ordem da fixture. A lista de favoritos é "mais novo primeiro".
		const cards = await fetchCardsByIds(['30', '5', '12'])

		expect(cards.map((card) => String(card.id))).toEqual(['30', '5', '12'])
	})

	it('should ask for several ids in one call, separated by commas', async () => {
		const calls = recordCalls()

		await fetchCardsByIds(['5', '12', '30'])

		expect(calls).toEqual([['5', '12', '30']])
	})

	it('should leave out an id the API does not know without breaking the list', async () => {
		// 999 não existe: a API responde 200 só com as cartas que existem.
		const cards = await fetchCardsByIds(['5', '999', '12'])

		expect(cards.map((card) => String(card.id))).toEqual(['5', '12'])
	})

	it('should return an empty list when none of the ids exists (the API answers 400)', async () => {
		const cards = await fetchCardsByIds(['998', '999'])

		expect(cards).toEqual([])
	})

	it('should not call the API for an empty list', async () => {
		const calls = recordCalls()

		await expect(fetchCardsByIds([])).resolves.toEqual([])

		expect(calls).toHaveLength(0)
	})

	it('should split more than 50 ids into more than one call', async () => {
		const calls = recordCalls()
		const ids = Array.from({ length: 120 }, (_, i) => String(i + 1))

		await fetchCardsByIds(ids)

		expect(calls.map((call) => call.length)).toEqual([50, 50, 20])
	})

	it('should merge the batches and keep the order of the ids', async () => {
		// 60 ids → 2 lotes. As cartas existentes (1 a 45) voltam na ordem pedida (decrescente).
		const ids = Array.from({ length: 60 }, (_, i) => String(60 - i))

		const cards = await fetchCardsByIds(ids)

		expect(cards.map((card) => card.id)).toEqual(
			Array.from({ length: 45 }, (_, i) => 45 - i),
		)
	})

	it('should reject on a real server error (not on a missing card)', async () => {
		server.use(
			http.get(CARDINFO_URL, () => new HttpResponse(null, { status: 500 })),
		)

		await expect(fetchCardsByIds(['5'])).rejects.toThrow()
	})
})

describe('fetchAllCards', () => {
	it('should ask for everything in ONE call, with no page size or offset', async () => {
		const calls: URLSearchParams[] = []
		server.use(
			http.get(CARDINFO_URL, ({ request }) => {
				calls.push(new URL(request.url).searchParams)
				return HttpResponse.json({ data: [] })
			}),
		)

		await fetchAllCards({ banlist: 'tcg', attribute: 'DARK', sort: 'name' })

		expect(calls).toHaveLength(1)
		expect(calls[0].get('banlist')).toBe('tcg')
		expect(calls[0].get('attribute')).toBe('DARK')
		expect(calls[0].get('sort')).toBe('name')
		expect(calls[0].has('num')).toBe(false)
		expect(calls[0].has('offset')).toBe(false)
	})

	it('should return the cards themselves, not the response envelope', async () => {
		server.use(
			http.get(CARDINFO_URL, () =>
				HttpResponse.json({ data: [{ id: 1 }, { id: 2 }] }),
			),
		)

		const cards = await fetchAllCards({ banlist: 'ocg' })

		expect(cards.map((card) => card.id)).toEqual([1, 2])
	})

	it('should return an empty list when no card matches (the API answers 400)', async () => {
		server.use(
			http.get(CARDINFO_URL, () =>
				HttpResponse.json(
					{ error: 'No card matching your query was found in the database.' },
					{ status: 400 },
				),
			),
		)

		await expect(fetchAllCards({ banlist: 'tcg', level: 12 })).resolves.toEqual(
			[],
		)
	})

	it('should reject on a real server error', async () => {
		server.use(
			http.get(CARDINFO_URL, () => new HttpResponse(null, { status: 500 })),
		)

		await expect(fetchAllCards({ banlist: 'tcg' })).rejects.toThrow()
	})
})
