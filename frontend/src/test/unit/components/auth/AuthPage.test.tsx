import { render, screen } from '@testing-library/react'
import AuthPage from '@/components/auth/AuthPage'

describe('AuthPage', () => {
	it('should put its content inside the shared panel', () => {
		render(
			<AuthPage>
				<h1>Entrar</h1>
			</AuthPage>,
		)

		const panel = screen.getByRole('heading', { name: 'Entrar' }).parentElement
		expect(panel).toHaveClass(
			'rounded-card',
			'border',
			'border-rule',
			'bg-panel',
			'p-lg',
		)
	})

	it('should be a narrow column centered on the vertical axis', () => {
		const { container } = render(
			<AuthPage>
				<h1>Entrar</h1>
			</AuthPage>,
		)

		expect(container.firstElementChild).toHaveClass(
			'max-w-104',
			'my-auto',
			'mx-auto',
		)
	})
})
