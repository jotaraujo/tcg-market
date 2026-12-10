import { render, screen } from '@testing-library/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import ErrorState from '@/components/ui/ErrorState'
import LoadingState from '@/components/ui/LoadingState'

// Higiene de tokens: espaçamento e raio vêm dos tokens do projeto (`--spacing-*`, `--radius-input`),
// não de escalas numéricas do Tailwind, para o tema ter uma só fonte de verdade.
describe('design token usage in the base components', () => {
	it('should round buttons and inputs with the input radius token', () => {
		render(
			<>
				<Button>Salvar</Button>
				<Input aria-label='Nome' />
			</>,
		)

		expect(screen.getByRole('button')).toHaveClass('rounded-input')
		expect(screen.getByLabelText('Nome')).toHaveClass('rounded-input')
	})

	// O foco do botão é o contorno global de 2px (`:focus-visible`), igual ao dos links.
	it('should not replace the global focus outline on buttons', () => {
		render(<Button>Salvar</Button>)

		const button = screen.getByRole('button')
		expect(button.className).not.toMatch(
			/focus-visible:outline-none|focus-visible:ring/,
		)
	})

	it('should space the loading and error states with spacing tokens', () => {
		const { container, rerender } = render(
			<LoadingState message='Carregando' />,
		)
		expect(container.firstElementChild).toHaveClass('p-lg', 'gap-md')

		rerender(<ErrorState message='Falhou' />)
		expect(container.firstElementChild).toHaveClass('p-lg', 'gap-md')
	})
})
