import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { useAvatarUrl } from '@/hooks/useAvatarUrl'
import { useAuthStore } from '@/stores/useAuthStore'
import { meFixture } from '@/test/mocks/fixtures/me'
import { server } from '@/test/mocks/server'
import {
	resetSupabaseMock,
	sessionOf,
	supabaseMock,
} from '@/test/mocks/supabase'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

const UPLOADED = 'https://projeto.supabase.test/storage/avatars/u1/1.png'
const GOOGLE = 'https://lh3.googleusercontent.com/a/ana'

const wrapper = ({ children }: { children: ReactNode }) => (
	<QueryClientProvider
		client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
	>
		{children}
	</QueryClientProvider>
)

const meReturns = (avatarUrl: string | null) =>
	server.use(
		http.get('*/api/me', () => HttpResponse.json({ ...meFixture, avatarUrl })),
	)

const login = (avatarUrl?: string) => {
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf('u1', 'ana@exemplo.com') },
		error: null,
	})
	useAuthStore.getState().setAuthenticated({
		id: 'u1',
		email: 'ana@exemplo.com',
		name: null,
		avatarUrl,
	})
}

beforeEach(() => {
	resetSupabaseMock()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
})

describe('useAvatarUrl', () => {
	it('should prefer the uploaded photo over the Google one', async () => {
		login(GOOGLE)
		meReturns(UPLOADED)

		const { result } = renderHook(() => useAvatarUrl(), { wrapper })

		await waitFor(() => expect(result.current).toBe(UPLOADED))
	})

	it('should fall back to the Google photo when nothing was uploaded', async () => {
		login(GOOGLE)
		meReturns(null)

		const { result } = renderHook(() => useAvatarUrl(), { wrapper })

		// Já vale a foto do Google antes de o perfil chegar, e continua valendo depois.
		expect(result.current).toBe(GOOGLE)
		await waitFor(() => expect(result.current).toBe(GOOGLE))
	})

	it('should be null (initials) for an email account that never uploaded one', async () => {
		login()
		meReturns(null)

		const { result } = renderHook(() => useAvatarUrl(), { wrapper })

		await waitFor(() => expect(result.current).toBeNull())
	})

	it('should be null when nobody is logged in', () => {
		const { result } = renderHook(() => useAvatarUrl(), { wrapper })

		expect(result.current).toBeNull()
	})
})
