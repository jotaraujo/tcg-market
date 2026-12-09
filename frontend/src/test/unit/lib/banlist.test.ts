import {
	BAN_FORMATS,
	BAN_SORT_OPTIONS,
	BAN_STATUS_LABELS,
	BAN_STATUS_OPTIONS,
	DEFAULT_BAN_FORMAT,
	filterByBanStatus,
	getBanStatus,
	isBanSort,
	isBanStatus,
	parseBanFormat,
	sortByBanStatus,
} from '@/lib/banlist'
import { makeCard } from '@/test/mocks/fixtures/cards'

describe('getBanStatus', () => {
	it('should return the status of the chosen format', () => {
		const card = makeCard(1, {
			banlist_info: { ban_tcg: 'Forbidden', ban_ocg: 'Limited' },
		})

		expect(getBanStatus(card, 'tcg')).toBe('Forbidden')
		expect(getBanStatus(card, 'ocg')).toBe('Limited')
	})

	it('should return null when the card is only restricted in the OTHER format', () => {
		// Ex.: "King of the Feral Imps" só tem ban_tcg. Na aba OCG não pode aparecer status.
		const card = makeCard(1, { banlist_info: { ban_tcg: 'Semi-Limited' } })

		expect(getBanStatus(card, 'ocg')).toBeNull()
	})

	it('should return null when the card has no banlist info at all', () => {
		expect(getBanStatus(makeCard(1), 'tcg')).toBeNull()
	})
})

describe('BAN_STATUS_LABELS', () => {
	it('should translate the three statuses the API sends', () => {
		expect(BAN_STATUS_LABELS).toEqual({
			Forbidden: 'Proibida',
			Limited: 'Limitada',
			'Semi-Limited': 'Semi-limitada',
		})
	})
})

describe('parseBanFormat', () => {
	it.each(BAN_FORMATS)('should accept the format "%s"', (format) => {
		expect(parseBanFormat(format)).toBe(format)
	})

	it.each([
		undefined,
		'',
		'goat',
		'OCG',
		'tcg,ocg',
		42,
		null,
		{},
	])('should fall back to the default for %j', (value) => {
		expect(parseBanFormat(value)).toBe(DEFAULT_BAN_FORMAT)
	})

	it('should default to TCG', () => {
		expect(DEFAULT_BAN_FORMAT).toBe('tcg')
	})
})

// Três cartas em ordem alfabética (a ordem que a API entrega com sort=name) + uma sem status.
const forbidden = makeCard(1, {
	name: 'A',
	banlist_info: { ban_tcg: 'Forbidden', ban_ocg: 'Limited' },
})
const limited = makeCard(2, {
	name: 'B',
	banlist_info: { ban_tcg: 'Limited' },
})
const semi = makeCard(3, {
	name: 'C',
	banlist_info: { ban_tcg: 'Semi-Limited', ban_ocg: 'Forbidden' },
})
const limited2 = makeCard(4, {
	name: 'D',
	banlist_info: { ban_tcg: 'Limited' },
})
const noStatusInTcg = makeCard(5, {
	name: 'E',
	banlist_info: { ban_ocg: 'Forbidden' },
})
const names = (cards: { name: string }[]) => cards.map((c) => c.name)

describe('sortByBanStatus', () => {
	const cards = [forbidden, limited, semi, limited2]

	it('should go from semi-limited to forbidden in "ban-asc"', () => {
		expect(names(sortByBanStatus(cards, 'tcg', 'ban-asc'))).toEqual([
			'C',
			'B',
			'D',
			'A',
		])
	})

	it('should go from forbidden to semi-limited in "ban-desc"', () => {
		expect(names(sortByBanStatus(cards, 'tcg', 'ban-desc'))).toEqual([
			'A',
			'B',
			'D',
			'C',
		])
	})

	it('should keep the incoming order inside the same status (the API sorted by name)', () => {
		const result = names(sortByBanStatus([limited2, limited], 'tcg', 'ban-asc'))

		expect(result).toEqual(['D', 'B'])
	})

	it('should use the status of the chosen format', () => {
		// No OCG: A = Limited, C = Forbidden.
		expect(names(sortByBanStatus([forbidden, semi], 'ocg', 'ban-asc'))).toEqual(
			['A', 'C'],
		)
	})

	it('should always put cards without status in this format at the end', () => {
		expect(
			names(
				sortByBanStatus([noStatusInTcg, semi, forbidden], 'tcg', 'ban-asc'),
			),
		).toEqual(['C', 'A', 'E'])
		expect(
			names(
				sortByBanStatus([noStatusInTcg, semi, forbidden], 'tcg', 'ban-desc'),
			),
		).toEqual(['A', 'C', 'E'])
	})

	it('should not mutate the list it receives', () => {
		const input = [forbidden, semi]

		sortByBanStatus(input, 'tcg', 'ban-asc')

		expect(names(input)).toEqual(['A', 'C'])
	})
})

describe('filterByBanStatus', () => {
	const cards = [forbidden, limited, semi, limited2, noStatusInTcg]

	it.each([
		['Forbidden', ['A']],
		['Limited', ['B', 'D']],
		['Semi-Limited', ['C']],
	] as const)('should keep only the "%s" cards', (status, expected) => {
		expect(names(filterByBanStatus(cards, 'tcg', status))).toEqual(expected)
	})

	it('should keep every card when no status is chosen', () => {
		expect(filterByBanStatus(cards, 'tcg', undefined)).toHaveLength(5)
	})

	it('should compare against the status of the chosen format', () => {
		// "Forbidden" no OCG: C e E (A é Limited lá).
		expect(names(filterByBanStatus(cards, 'ocg', 'Forbidden'))).toEqual([
			'C',
			'E',
		])
	})
})

describe('BAN_SORT_OPTIONS / isBanSort', () => {
	it('should offer both directions with short labels, most restricted first', () => {
		expect(BAN_SORT_OPTIONS).toEqual([
			{
				value: 'ban-desc',
				label: 'Mais restritas primeiro',
				shortLabel: 'Mais restritas',
			},
			{
				value: 'ban-asc',
				label: 'Menos restritas primeiro',
				shortLabel: 'Menos restritas',
			},
		])
	})

	it('should recognise only the two ban sorts', () => {
		expect(isBanSort('ban-asc')).toBe(true)
		expect(isBanSort('ban-desc')).toBe(true)
		expect(isBanSort('name')).toBe(false)
		expect(isBanSort('')).toBe(false)
		expect(isBanSort(undefined)).toBe(false)
	})
})

describe('BAN_STATUS_OPTIONS / isBanStatus', () => {
	it('should list the three statuses from the most to the least restrictive', () => {
		expect(BAN_STATUS_OPTIONS).toEqual([
			{ value: 'Forbidden', label: 'Proibida' },
			{ value: 'Limited', label: 'Limitada' },
			{ value: 'Semi-Limited', label: 'Semi-limitada' },
		])
	})

	it('should recognise only the three statuses the API sends', () => {
		expect(isBanStatus('Forbidden')).toBe(true)
		expect(isBanStatus('Limited')).toBe(true)
		expect(isBanStatus('Semi-Limited')).toBe(true)
		expect(isBanStatus('')).toBe(false)
		expect(isBanStatus('Proibida')).toBe(false)
		expect(isBanStatus(undefined)).toBe(false)
	})
})
