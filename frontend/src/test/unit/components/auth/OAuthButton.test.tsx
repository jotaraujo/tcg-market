import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import OAuthButton from '@/components/auth/OAuthButton'
import { resetSupabaseMock, supabaseMock } from '@/test/mocks/supabase'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

const callbackWith = (destination: string) =>
	`${window.location.origin}/auth/callback?redirect=${encodeURIComponent(destination)}`

describe('OAuthButton', () => {
	beforeEach(() => {
		resetSupabaseMock()
	})

	it('should start the Google sign-in with the safe destination as redirectTo', async () => {
		const user = userEvent.setup()
		render(<OAuthButton redirect='/favorites' />)

		await user.click(
			screen.getByRole('button', { name: /continuar com google/i }),
		)

		expect(supabaseMock.auth.signInWithOAuth).toHaveBeenCalledWith({
			provider: 'google',
			options: { redirectTo: callbackWith('/favorites') },
		})
	})

	it('should fall back to the marketplace when there is no destination', async () => {
		const user = userEvent.setup()
		render(<OAuthButton />)

		await user.click(screen.getByRole('button', { name: /google/i }))

		expect(supabaseMock.auth.signInWithOAuth).toHaveBeenCalledWith({
			provider: 'google',
			options: { redirectTo: callbackWith('/marketplace') },
		})
	})

	it('should ignore an external destination', async () => {
		const user = userEvent.setup()
		render(<OAuthButton redirect='//evil.example.com' />)

		await user.click(screen.getByRole('button', { name: /google/i }))

		expect(supabaseMock.auth.signInWithOAuth).toHaveBeenCalledWith({
			provider: 'google',
			options: { redirectTo: callbackWith('/marketplace') },
		})
	})

	it('should disable the button while the request is in flight', async () => {
		const user = userEvent.setup()
		let finish: (value: unknown) => void = () => {}
		supabaseMock.auth.signInWithOAuth.mockReturnValue(
			new Promise((resolve) => {
				finish = resolve
			}),
		)
		render(<OAuthButton />)

		await user.click(screen.getByRole('button', { name: /google/i }))

		expect(
			await screen.findByRole('button', { name: /abrindo google/i }),
		).toBeDisabled()

		finish({ data: {}, error: null })

		expect(
			await screen.findByRole('button', { name: /continuar com google/i }),
		).toBeEnabled()
	})

	it('should show an error and allow trying again when the request fails', async () => {
		const user = userEvent.setup()
		supabaseMock.auth.signInWithOAuth.mockResolvedValue({
			data: {},
			error: { message: 'boom' },
		})
		render(<OAuthButton />)

		await user.click(screen.getByRole('button', { name: /google/i }))

		expect(await screen.findByRole('alert')).toHaveTextContent(
			/não foi possível entrar com o google/i,
		)
		expect(screen.getByRole('button', { name: /google/i })).toBeEnabled()
	})
})