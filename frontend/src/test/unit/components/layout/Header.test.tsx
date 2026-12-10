import { screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import Header from '@/components/layout/Header'
import { renderWithClient } from '@/test/utils'

// O Header só junta peças: as que falam com o roteador, a busca e a sessão viram stubs.
vi.mock('@tanstack/react-router', () => ({
	Link: ({ to, ...props }: ComponentProps<'a'> & { to: string }) => (
		<a href={to} {...props} />
	),
}))
vi.mock('@/components/layout/SearchBar', () => ({ default: () => null }))
vi.mock('@/components/layout/UserMenu', () => ({ default: () => null }))
vi.mock('@/components/layout/MobileMenu', () => ({ default: () => null }))
vi.mock('@/components/layout/NavLinks', () => ({ default: () => null }))

describe('Header', () => {
	it('should link to the home with the logo as its accessible name', () => {
		renderWithClient(<Header />)

		expect(
			screen.getByRole('link', { name: /Logo TCGMarket/ }),
		).toHaveAttribute('href', '/')
	})

	// O jsdom não calcula layout: o que se garante aqui é o contrato que o CSS usa. Em 320 px o
	// wordmark empurrava o menu 39 px para fora da pílula (medido no navegador).
	it('should hide the wordmark text on screens narrower than 375px', () => {
		renderWithClient(<Header />)

		const wordmark = screen.getByText('TCG Market')
		expect(wordmark).toHaveClass('hidden', 'min-[375px]:inline')
	})
})
