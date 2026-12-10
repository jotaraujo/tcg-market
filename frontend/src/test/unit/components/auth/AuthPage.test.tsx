import { render, screen } from '@testing-library/react'
import AuthPage from '@/components/auth/AuthPage'

describe('AuthPage', () => {
	// Os formulários cabem numa tela de 800px sem rolar a página: o painel e o respiro vertical
	// são compactos (medido no navegador: login e cadastro sem rolagem em 1280x800 e 1366x768).
	it('should keep the panel and the page padding compact', () => {
		const { container } = render(
			<AuthPage>
				<h1>Entrar</h1>
			</AuthPage>,
		)

		expect(container.firstElementChild).toHaveClass('py-md')
		expect(container.firstElementChild?.firstElementChild).toHaveClass(
			'gap-md',
			'p-lg',
		)
	})

	it('should take a wider column when the form has fields side by side', () => {
		const { container } = render(
			<AuthPage width='medium'>
				<h1>Cadastro</h1>
			</AuthPage>,
		)

		expect(container.firstElementChild).toHaveClass('max-w-144')
	})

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
