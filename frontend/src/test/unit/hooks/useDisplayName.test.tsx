import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useDisplayName } from '@/hooks/useDisplayName'
import { useAuthStore } from '@/stores/useAuthStore'
import { meFixture } from '@/test/mocks/fixtures/me'
import {
	resetSupabaseMock,
	sessionOf,
	supabaseMock,
} from '@/test/mocks/supabase'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

const wrapperWith = (queryClient: QueryClient) => {
	const Wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	return Wrapper
}

const login = (name: string | null) => {
	useAuthStore.setState(useAuthStore.getInitialState(), true)
	useAuthStore
		.getState()
		.setAuthenticated({ id: 'u1', email: 'ana@exemplo.com', name })
}

beforeEach(() => {
	resetSupabaseMock()
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf('u1', 'ana@exemplo.com') },
		error: null,
	})
})

describe('useDisplayName', () => {
	it('should prefer the profile name (the nickname) over the session name', async () => {
		login('Nome do Google')
		const queryClient = new QueryClient()
		queryClient.setQueryData(['me', 'u1'], meFixture)
		const { result } = renderHook(() => useDisplayName(), {
			wrapper: wrapperWith(queryClient),
		})

		await waitFor(() => expect(result.current).toBe(meFixture.name))
	})

	it('should fall back to the session name while the profile has none', () => {
		login('Nome do Google')
		const queryClient = new QueryClient()
		queryClient.setQueryData(['me', 'u1'], { ...meFixture, name: null })
		const { result } = renderHook(() => useDisplayName(), {
			wrapper: wrapperWith(queryClient),
		})

		expect(result.current).toBe('Nome do Google')
	})

	it('should be null when nobody has a name, so the screen can show the e-mail', () => {
		login(null)
		const queryClient = new QueryClient()
		queryClient.setQueryData(['me', 'u1'], { ...meFixture, name: null })
		const { result } = renderHook(() => useDisplayName(), {
			wrapper: wrapperWith(queryClient),
		})

		expect(result.current).toBeNull()
	})
})
