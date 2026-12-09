import { render, screen } from '@testing-library/react'
import ProfileValue from '@/components/profile/ProfileValue'
import type { FavoritesValue } from '@/lib/portfolio'

const value = (overrides: Partial<FavoritesValue> = {}): FavoritesValue => ({
	totalUsd: 8.25,
	pricedCount: 3,
	unpricedCount: 0,
	...overrides,
})

// 8,25 * 5,6637 = 46,727025
const RATE = 5.6637

describe('ProfileValue', () => {
	it('should show the total in reais as the main figure, with the dollar value beside it', () => {
		render(<ProfileValue value={value()} rate={RATE} />)

		expect(screen.getByText(/R\$\s*46,73/)).toBeInTheDocument()
		expect(screen.getByText(/\$8\.25/)).toBeInTheDocument()
	})

	it('should fall back to dollars when there is no exchange rate', () => {
		render(<ProfileValue value={value()} />)

		expect(screen.getByText('$8.25')).toBeInTheDocument()
		expect(screen.queryByText(/R\$/)).not.toBeInTheDocument()
	})

	it.each([
		[1, '1 carta'],
		[3, '3 cartas'],
	])('should count %i priced cards as "%s"', (pricedCount, label) => {
		render(<ProfileValue value={value({ pricedCount })} rate={RATE} />)

		expect(screen.getByText(new RegExp(`(^|·\\s)${label}(\\s·|$)`))).toBeInTheDocument()
	})

	it('should count the cards without a price in the total, and say how many they are', () => {
		render(
			<ProfileValue
				value={value({ pricedCount: 3, unpricedCount: 2 })}
				rate={RATE}
			/>,
		)

		expect(screen.getByText(/5 cartas/)).toBeInTheDocument()
		expect(screen.getByText(/2 sem preço/)).toBeInTheDocument()
	})

	it('should not mention cards without a price when every card has one', () => {
		render(<ProfileValue value={value()} rate={RATE} />)

		expect(screen.queryByText(/sem preço/i)).not.toBeInTheDocument()
	})

	it('should not show a zero total when no card has a price', () => {
		render(
			<ProfileValue
				value={{ totalUsd: 0, pricedCount: 0, unpricedCount: 2 }}
				rate={RATE}
			/>,
		)

		expect(screen.getByText(/sem preço de mercado/i)).toBeInTheDocument()
		expect(screen.getByText(/2 cartas/)).toBeInTheDocument()
		expect(screen.getByText(/nenhuma com preço/i)).toBeInTheDocument()
		expect(screen.queryByText(/R\$|\$0/)).not.toBeInTheDocument()
	})

	it('should say what the figure is', () => {
		render(<ProfileValue value={value()} rate={RATE} />)

		expect(
			screen.getByText(/valor estimado dos seus favoritos/i),
		).toBeInTheDocument()
	})
})
