import { render, screen } from '@testing-library/react'
import Footer from '@/components/layout/Footer'

describe('Footer', () => {
	it('should be the page footer with the closing statement', () => {
		render(<Footer />)

		expect(screen.getByRole('contentinfo')).toBeInTheDocument()
		expect(
			screen.getByText('Seu próximo trade começa aqui.'),
		).toBeInTheDocument()
	})

	it('should show the current year, not a hard-coded one', () => {
		vi.useFakeTimers({ toFake: ['Date'] })
		vi.setSystemTime(new Date('2031-05-01T12:00:00Z'))
		try {
			render(<Footer />)

			expect(screen.getByText(/· 2031/)).toBeInTheDocument()
		} finally {
			vi.useRealTimers()
		}
	})

	// O `sr-only` do link é `position:absolute`: sem `relative` aqui ele escapava do <main> e a
	// janela ganhava uma barra de rolagem (medido no navegador: html 830px numa tela de 800px).
	it('should be the containing block of its visually hidden text', () => {
		render(<Footer />)

		expect(screen.getByRole('contentinfo')).toHaveClass('relative')
	})

	it('should credit the data sources', () => {
		render(<Footer />)

		expect(screen.getByText(/YGOPRODECK e JustTCG/)).toBeInTheDocument()
	})

	it('should open the repository in another tab without leaking the opener', () => {
		render(<Footer />)

		const link = screen.getByRole('link', { name: /GitHub/ })
		expect(link).toHaveAttribute(
			'href',
			'https://github.com/jotaraujo/tcg-market',
		)
		expect(link).toHaveAttribute('target', '_blank')
		expect(link).toHaveAttribute('rel', 'noopener noreferrer')
	})
})
