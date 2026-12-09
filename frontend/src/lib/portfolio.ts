import type { Card } from '@/types/card'
import { getCardPriceUsd } from './pricing'

export interface FavoritesValue {
	/** Soma, em dólares, das cartas que têm preço. */
	totalUsd: number
	pricedCount: number
	/** Cartas fora da soma: sem preço de mercado conhecido. */
	unpricedCount: number
}

/**
 * Valor estimado de um conjunto de cartas. Quem não tem preço fica fora da soma e é
 * contado à parte, para a tela poder dizer "N sem preço" em vez de fingir que valem 0.
 */
export const summarizeFavoritesValue = (
	cards: Pick<Card, 'card_prices' | 'card_sets'>[],
): FavoritesValue => {
	let totalCents = 0
	let pricedCount = 0

	for (const card of cards) {
		const usd = getCardPriceUsd(card)
		if (usd === null) continue

		// Soma em centavos inteiros: 0.1 + 0.2 em dólar dá 0.30000000000000004.
		totalCents += Math.round(usd * 100)
		pricedCount++
	}

	return {
		totalUsd: totalCents / 100,
		pricedCount,
		unpricedCount: cards.length - pricedCount,
	}
}
