import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetAuth } from '@/lib/auth'
import { useAuthStore } from '@/stores/useAuthStore'
import { resetSupabaseMock, supabaseMock } from '@/test/mocks/supabase'
import { renderApp } from '@/test/renderApp'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

describe('Google sign-in on the auth pages', () => {
	beforeEach(() => {
		resetSupabaseMock()
		resetAuth()
		useAuthStore.setState(useAuthStore.getInitialState(), true)
	})

	it('should carry the login destination into the Google redirect', async () => {
		const user = userEvent.setup()
		renderApp('/login?redirect=%2Ffavorites')

		await user.click(
			await screen.findByRole('button', { name: /continuar com google/i }),
		)

		expect(supabaseMock.auth.signInWithOAuth).toHaveBeenCalledWith({
			provider: 'google',
			options: {
				redirectTo: `${window.location.origin}/auth/callback?redirect=%2Ffavorites`,
			},
		})
	})

	it('should offer Google on the sign-up page too', async () => {
		const user = userEvent.setup()
		renderApp('/signup')

		await user.click(
			await screen.findByRole('button', { name: /continuar com google/i }),
		)

		expect(supabaseMock.auth.signInWithOAuth).toHaveBeenCalledWith({
			provider: 'google',
			options: {
				redirectTo: `${window.location.origin}/auth/callback?redirect=%2Fmarketplace`,
			},
		})
	})
})