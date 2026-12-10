import { screen } from '@testing-library/react'
import { resetAuth } from '@/lib/auth'
import { useAuthStore } from '@/stores/useAuthStore'
import { resetSupabaseMock, supabaseMock } from '@/test/mocks/supabase'
import { renderApp } from '@/test/renderApp'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

beforeEach(() => {
	resetSupabaseMock()
	resetAuth()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: null },
		error: null,
	})
})

describe('root layout', () => {
	// 100vh é a altura com a barra do navegador recolhida: no celular, com ela visível, o fim da
	// página ficava escondido. O dvh acompanha a área realmente visível.
	it('should fill the visible screen (dvh), not the 100vh of a collapsed browser bar', async () => {
		renderApp('/login')

		const shell = (await screen.findByRole('main')).parentElement
		expect(shell).toHaveClass('h-dvh', 'overflow-hidden')
		expect(shell).not.toHaveClass('h-screen')
	})

	it('should end every page with the footer, after the page content', async () => {
		renderApp('/login')

		const heading = await screen.findByRole('heading', { name: 'Entrar' })
		const footer = screen.getByRole('contentinfo')

		expect(
			heading.compareDocumentPosition(footer) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy()
		expect(footer.closest('main')).not.toBeNull()
		// O miolo é uma coluna flex que cresce: é o que permite `my-auto` centralizar o formulário.
		expect(footer.previousElementSibling).toHaveClass(
			'flex',
			'flex-1',
			'flex-col',
		)
	})
})
