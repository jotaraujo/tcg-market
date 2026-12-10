import { render, screen } from '@testing-library/react'
import FormField from '@/components/auth/FormField'

describe('FormField', () => {
	it('should tie the label to the input', () => {
		render(<FormField id='email' label='E-mail' />)

		expect(screen.getByLabelText('E-mail')).toBeInTheDocument()
	})

	// Mensagem de erro é frase, não rótulo: 14px (`text-prose`), não os 12,8px do `text-sm`.
	it('should show the error as readable prose and link it to the input', () => {
		render(
			<FormField id='email' label='E-mail' error='Informe um e-mail válido.' />,
		)

		const error = screen.getByText('Informe um e-mail válido.')
		expect(error).toHaveClass('text-prose')
		expect(error).not.toHaveClass('text-sm')
		expect(screen.getByLabelText('E-mail')).toHaveAttribute(
			'aria-describedby',
			error.id,
		)
	})
})
