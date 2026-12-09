import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useMe } from '@/hooks/useMe'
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
		defaultOptions: { queries: { retry: false } },
	})
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	return { queryClient, wrapper }
}

const login = (id = 'u1') => {
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf(id, 'ana@exemplo.com') },
		error: null,
	})
	useAuthStore
		.getState()
		.setAuthenticated({ id, email: 'ana@exemplo.com', name: null })
}

beforeEach(() => {
	resetSupabaseMock()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
})

describe('useMe', () => {
	it('should load the profile of the logged-in user', async () => {
		login()
		const { wrapper } = setup()

		const { result } = renderHook(() => useMe(), { wrapper })

		await waitFor(() => expect(result.current.data).toEqual(meFixture))
	})

	it('should cache under a key that includes the user id', async () => {
		login('u1')
		const { queryClient, wrapper } = setup()

		const { result } = renderHook(() => useMe(), { wrapper })
		await waitFor(() => expect(result.current.isSuccess).toBe(true))

		// Outro usuário nunca lê o cache deste: a chave carrega o id.
		expect(queryClient.getQueryData(['me', 'u1'])).toEqual(meFixture)
		expect(queryClient.getQueryData(['me', 'u2'])).toBeUndefined()
	})

	it('should not call the API while there is no logged-in user', async () => {
		const hit = vi.fn()
		server.use(
			http.get('*/api/me', () => (hit(), HttpResponse.json(meFixture))),
		)
		const { wrapper } = setup()

		const { result } = renderHook(() => useMe(), { wrapper })

		await new Promise((resolve) => setTimeout(resolve, 50))
		// 'pending' = a query nem rodou. Sem `enabled` ela rodaria, falharia (sem sessão)
		// e viraria 'error': só o hit/fetchStatus não distinguem os dois casos.
		expect(result.current.status).toBe('pending')
		expect(result.current.fetchStatus).toBe('idle')
		expect(supabaseMock.auth.getSession).not.toHaveBeenCalled()
		expect(hit).not.toHaveBeenCalled()
	})

	it('should not retry on a 4xx (a rejected token will not get better)', async () => {
		login()
		const hit = vi.fn()
		server.use(
			http.get('*/api/me', () => {
				hit()
				return HttpResponse.json(
					{ error: { code: 'UNAUTHORIZED', message: 'x' } },
					{ status: 401 },
				)
			}),
		)
		const { wrapper } = setup()

		const { result } = renderHook(() => useMe(), { wrapper })

		await waitFor(() => expect(result.current.isError).toBe(true))
		expect(hit).toHaveBeenCalledTimes(1)
	})

	it('should retry on a server failure (cold start, Auth briefly down)', async () => {
		login()
		let calls = 0
		server.use(
			http.get('*/api/me', () => {
				calls += 1
				return calls === 1
					? HttpResponse.json(
							{ error: { code: 'AUTH_UNAVAILABLE', message: 'x' } },
							{ status: 503 },
						)
					: HttpResponse.json(meFixture)
			}),
		)
		const { wrapper } = setup()

		const { result } = renderHook(() => useMe(), { wrapper })

		await waitFor(() => expect(result.current.data).toEqual(meFixture), {
			timeout: 4000,
		})
		expect(calls).toBe(2)
	})
})
