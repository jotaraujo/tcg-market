import { initAuth, resetAuth, signInWithEmail, whenAuthReady } from '@/lib/auth'
import { queryClient } from '@/lib/queryClient'
import { useAuthStore } from '@/stores/useAuthStore'
import { useSearchHistoryStore } from '@/stores/useSearchHistoryStore'
import {
	emitAuthEvent,
	resetSupabaseMock,
	sessionOf,
	supabaseMock,
} from '@/test/mocks/supabase'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

beforeEach(() => {
	resetSupabaseMock()
	resetAuth()
	queryClient.clear()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
})

describe('initAuth', () => {
	it('should mirror the session into the store when there is one at startup', async () => {
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session: sessionOf('u1', 'a@b.co') },
		})

		await initAuth()

		expect(useAuthStore.getState()).toMatchObject({
			status: 'authenticated',
			user: { id: 'u1', email: 'a@b.co', name: null },
		})
	})

	it('should become unauthenticated when there is no session at startup', async () => {
		await initAuth()

		expect(useAuthStore.getState()).toMatchObject({
			status: 'unauthenticated',
			user: null,
		})
	})

	it('should become unauthenticated when reading the session fails', async () => {
		supabaseMock.auth.getSession.mockRejectedValue(new Error('network'))

		await initAuth()

		expect(useAuthStore.getState().status).toBe('unauthenticated')
	})

	it('should subscribe only once when called repeatedly', async () => {
		await Promise.all([initAuth(), initAuth(), whenAuthReady()])

		expect(supabaseMock.auth.onAuthStateChange).toHaveBeenCalledTimes(1)
		expect(supabaseMock.auth.getSession).toHaveBeenCalledTimes(1)
	})

	it('should use full_name from the user metadata as the name', async () => {
		await initAuth()
		const session = sessionOf('u1', 'a@b.co')
		session.user.user_metadata = { full_name: 'Ana Souza' }

		emitAuthEvent('SIGNED_IN', session)

		expect(useAuthStore.getState().user?.name).toBe('Ana Souza')
	})

	describe('account details mirrored from the session', () => {
		const signInWith = async (
			patch: (user: ReturnType<typeof sessionOf>['user']) => void,
		) => {
			await initAuth()
			const session = sessionOf('u1', 'a@b.co')
			patch(session.user)
			emitAuthEvent('SIGNED_IN', session)
			return useAuthStore.getState().user
		}

		it.each([
			['avatar_url', { avatar_url: 'https://lh3.googleusercontent.com/a/ana' }],
			['picture', { picture: 'https://lh3.googleusercontent.com/a/ana' }],
		])('should read the avatar from %s', async (_key, metadata) => {
			const user = await signInWith((u) => {
				u.user_metadata = metadata
			})

			expect(user?.avatarUrl).toBe('https://lh3.googleusercontent.com/a/ana')
		})

		it('should prefer avatar_url over picture when both exist', async () => {
			const user = await signInWith((u) => {
				u.user_metadata = {
					avatar_url: 'https://exemplo.com/enviada.png',
					picture: 'https://lh3.googleusercontent.com/a/ana',
				}
			})

			expect(user?.avatarUrl).toBe('https://exemplo.com/enviada.png')
		})

		it.each([
			['not a URL', 'ana.png'],
			['an http URL', 'http://exemplo.com/ana.png'],
			['a javascript: URL', 'javascript:alert(1)'],
			['an empty string', ''],
		])('should ignore an avatar that is %s', async (_label, value) => {
			const user = await signInWith((u) => {
				u.user_metadata = { avatar_url: value }
			})

			expect(user?.avatarUrl).toBeNull()
		})

		it('should have no avatar when the metadata has none', async () => {
			const user = await signInWith(() => {})

			expect(user?.avatarUrl).toBeNull()
		})

		it('should expose when the account was created', async () => {
			const user = await signInWith(() => {})

			expect(user?.createdAt).toBe('2026-01-01T00:00:00Z')
		})

		it.each([
			['google', 'google'],
			['email', 'email'],
			['github', null],
		])('should map the provider %s to %s', async (provider, expected) => {
			const user = await signInWith((u) => {
				u.app_metadata = { provider }
			})

			expect(user?.provider).toBe(expected)
		})

		it('should have no provider when the metadata has none', async () => {
			const user = await signInWith(() => {})

			expect(user?.provider).toBeNull()
		})

		it('should mark the e-mail as verified only after it was confirmed', async () => {
			const unverified = await signInWith(() => {})
			expect(unverified?.emailVerified).toBe(false)

			useAuthStore.setState(useAuthStore.getInitialState(), true)
			const verified = await signInWith((u) => {
				u.email_confirmed_at = '2026-01-02T00:00:00Z'
			})
			expect(verified?.emailVerified).toBe(true)
		})
	})

	it('should clear the search history on SIGNED_OUT, so the next person on this device does not see it', async () => {
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session: sessionOf('u1', 'a@b.co') },
		})
		await initAuth()
		useSearchHistoryStore.setState({ terms: ['Exodia', 'Blue-Eyes'] })

		emitAuthEvent('SIGNED_OUT', null)

		expect(useSearchHistoryStore.getState().terms).toEqual([])
	})

	it('should clear the store and the query cache on SIGNED_OUT', async () => {
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session: sessionOf('u1', 'a@b.co') },
		})
		await initAuth()
		queryClient.setQueryData(['favorites', 'u1'], ['1'])

		emitAuthEvent('SIGNED_OUT', null)

		expect(queryClient.getQueryData(['favorites', 'u1'])).toBeUndefined()
		expect(useAuthStore.getState()).toMatchObject({
			status: 'unauthenticated',
			user: null,
		})
	})
})

describe('signInWithEmail', () => {
	const credentials = { email: 'a@b.co', password: 'secret123' }

	it.each([
		['invalid_credentials', 'invalid_credentials'],
		['email_not_confirmed', 'email_not_confirmed'],
		['over_request_rate_limit', 'unknown'],
	])('should map the Supabase error %s to AuthFailure(%s)', async (supabaseCode, expected) => {
		supabaseMock.auth.signInWithPassword.mockResolvedValue({
			data: {},
			error: { code: supabaseCode, message: 'boom' },
		})

		await expect(signInWithEmail(credentials)).rejects.toMatchObject({
			name: 'AuthFailure',
			code: expected,
		})
	})

	it('should resolve when Supabase returns no error', async () => {
		await expect(signInWithEmail(credentials)).resolves.toBeUndefined()
		expect(supabaseMock.auth.signInWithPassword).toHaveBeenCalledWith(
			credentials,
		)
	})
})
