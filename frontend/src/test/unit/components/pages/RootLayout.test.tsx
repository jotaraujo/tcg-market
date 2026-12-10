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
	it('should end every page with the footer, after the page content', async () => {
		renderApp('/login')

		const heading = await screen.findByRole('heading', { name: 'Entrar' })
		const footer = screen.getByRole('contentinfo')

		expect(
			heading.compareDocumentPosition(footer) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy()
		expect(footer.closest('main')).not.toBeNull()
	})
})
