import {
	BAN_FORMATS,
	BAN_STATUS_LABELS,
	DEFAULT_BAN_FORMAT,
	getBanStatus,
	parseBanFormat,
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
