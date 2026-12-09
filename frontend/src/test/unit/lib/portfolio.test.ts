import { summarizeFavoritesValue } from '@/lib/portfolio'
import type { Card, CardPrice, CardSet } from '@/types/card'

type Priced = Pick<Card, 'card_prices' | 'card_sets'>

const prices = (tcgplayer_price: string): CardPrice[] => [
	{
		tcgplayer_price,
		ebay_price: '0',
		amazon_price: '0',
		coolstuffinc_price: '0',
	},
]

const sets = (...setPrices: string[]): CardSet[] =>
	setPrices.map((set_price, i) => ({
		set_name: `Set ${i}`,
		set_code: `SET-EN00${i}`,
		set_rarity: 'Common',
		set_rarity_code: '(C)',
		set_price,
	}))

const priced = (usd: string): Priced => ({
	card_prices: prices(usd),
	card_sets: [],
})

const unpriced: Priced = { card_prices: prices('0'), card_sets: sets('0') }

describe('summarizeFavoritesValue', () => {
	it('soma os preços das cartas', () => {
		expect(
			summarizeFavoritesValue([priced('1.50'), priced('2.25'), priced('10')]),
		).toMatchObject({ totalUsd: 13.75, pricedCount: 3 })
	})

	it('não soma nem conta como "com preço" as cartas sem preço', () => {
		expect(
			summarizeFavoritesValue([priced('2.00'), unpriced, unpriced]),
		).toEqual({ totalUsd: 2, pricedCount: 1, unpricedCount: 2 })
	})

	it('devolve zeros para uma lista vazia', () => {
		expect(summarizeFavoritesValue([])).toEqual({
			totalUsd: 0,
			pricedCount: 0,
			unpricedCount: 0,
		})
	})

	it('devolve total 0 quando nenhuma carta tem preço', () => {
		expect(summarizeFavoritesValue([unpriced, unpriced])).toEqual({
			totalUsd: 0,
			pricedCount: 0,
			unpricedCount: 2,
		})
	})

	it('não acumula erro de ponto flutuante (0,1 + 0,2 = 0,3)', () => {
		// Em ponto flutuante puro, 0.1 + 0.2 === 0.30000000000000004.
		expect(
			summarizeFavoritesValue([priced('0.10'), priced('0.20')]).totalUsd,
		).toBe(0.3)
	})

	it('arredonda cada preço para centavos antes de somar', () => {
		// 0.29 * 100 === 28.999999999999996 e 0.57 * 100 === 56.99999999999999:
		// sem Math.round o total sai 0.8599999999999999 (ou 0.84, se truncar).
		expect(
			summarizeFavoritesValue([priced('0.29'), priced('0.57')]).totalUsd,
		).toBe(0.86)
	})

	it('usa a mesma regra de preço da carta (cai para o menor set_price)', () => {
		const onlySetPrice: Priced = {
			card_prices: prices('0.00'),
			card_sets: sets('0', '3.40', '2.10'),
		}

		expect(summarizeFavoritesValue([onlySetPrice])).toEqual({
			totalUsd: 2.1,
			pricedCount: 1,
			unpricedCount: 0,
		})
	})
})
