import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { useUpdateNickname } from '@/hooks/useUpdateNickname'
import { NicknameError } from '@/lib/nickname'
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

function setup() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	})
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	return { queryClient, wrapper }
}

beforeEach(() => {
	resetSupabaseMock()
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf('u1', 'ana@exemplo.com') },
		error: null,
	})
	useAuthStore.setState(useAuthStore.getInitialState(), true)
	useAuthStore
		.getState()
		.setAuthenticated({ id: 'u1', email: 'ana@exemplo.com', name: null })
})

describe('useUpdateNickname', () => {
	it('should send { name } and put the name the server returned in the cache', async () => {
		let sent: unknown
		server.use(
			http.patch('*/api/me', async ({ request }) => {
				sent = await request.json()
				// O servidor apara: é o valor dele que vale, não o digitado.
				return HttpResponse.json({ id: 'u1', name: 'Ana Duelista' })
			}),
		)
		const { queryClient, wrapper } = setup()
		queryClient.setQueryData(['me', 'u1'], meFixture)
		const { result } = renderHook(() => useUpdateNickname(), { wrapper })

		await act(() => result.current.mutateAsync('  Ana Duelista  '))

		expect(sent).toEqual({ name: '  Ana Duelista  ' })
		expect(queryClient.getQueryData(['me', 'u1'])).toEqual({
			...meFixture,
			name: 'Ana Duelista',
		})
	})

	it('should refetch /api/me when the profile was not in the cache yet', async () => {
		const { queryClient, wrapper } = setup()
		const { result } = renderHook(() => useUpdateNickname(), { wrapper })
		const spy = vi.spyOn(queryClient, 'invalidateQueries')

		await act(() => result.current.mutateAsync('Ana'))

		expect(spy).toHaveBeenCalledWith({ queryKey: ['me', 'u1'] })
	})

	it.each([
		[400, 'INVALID'],
		[401, 'SESSION_EXPIRED'],
		[429, 'RATE_LIMITED'],
		[500, 'SERVER_ERROR'],
	])('should fail with a classified NicknameError on HTTP %s and keep the cache', async (status, code) => {
		server.use(
			http.patch('*/api/me', () =>
				HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status }),
			),
		)
		const { queryClient, wrapper } = setup()
		queryClient.setQueryData(['me', 'u1'], meFixture)
		const { result } = renderHook(() => useUpdateNickname(), { wrapper })

		const failure = await act(() =>
			result.current.mutateAsync('Ana').catch((error) => error),
		)

		expect(failure).toBeInstanceOf(NicknameError)
		expect(failure.code).toBe(code)
		expect(queryClient.getQueryData(['me', 'u1'])).toEqual(meFixture)
	})

	it('should classify a dropped connection as NETWORK', async () => {
		server.use(http.patch('*/api/me', () => HttpResponse.error()))
		const { wrapper } = setup()
		const { result } = renderHook(() => useUpdateNickname(), { wrapper })

		const failure = await act(() =>
			result.current.mutateAsync('Ana').catch((error) => error),
		)

		expect(failure.code).toBe('NETWORK')
	})
})
