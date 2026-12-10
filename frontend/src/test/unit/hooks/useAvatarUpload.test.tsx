import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { useAvatarUpload } from '@/hooks/useAvatarUpload'
import { useAuthStore } from '@/stores/useAuthStore'
import { meFixture } from '@/test/mocks/fixtures/me'
import { server } from '@/test/mocks/server'
import {
	resetSupabaseMock,
	sessionOf,
	storageBucketMock,
	supabaseMock,
} from '@/test/mocks/supabase'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

const png = (size = 1024) => {
	const file = new File(['x'], 'foto.png', { type: 'image/png' })
	Object.defineProperty(file, 'size', { value: size })
	return file
}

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
	vi.spyOn(Date, 'now').mockReturnValue(1733850000000)
})

afterEach(() => {
	vi.restoreAllMocks()
})

const NEW_URL =
	'https://projeto.supabase.test/storage/v1/object/public/avatars/u1/1733850000000.png'

describe('useAvatarUpload', () => {
	it('should upload, save the URL in the backend and show the new photo from the cache', async () => {
		let saved: unknown
		server.use(
			http.patch('*/api/me', async ({ request }) => {
				saved = await request.json()
				return HttpResponse.json({ id: 'u1', avatarUrl: NEW_URL })
			}),
		)
		storageBucketMock.list.mockResolvedValue({
			data: [{ name: '1700000000000.jpg' }, { name: '1733850000000.png' }],
			error: null,
		})
		const { queryClient, wrapper } = setup()
		queryClient.setQueryData(['me', 'u1'], meFixture)
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })

		await act(() => result.current.mutateAsync(png()))

		expect(saved).toEqual({ avatarUrl: NEW_URL })
		expect(queryClient.getQueryData(['me', 'u1'])).toEqual({
			...meFixture,
			avatarUrl: NEW_URL,
		})
		// a antiga sai, a nova fica
		expect(storageBucketMock.remove).toHaveBeenCalledWith([
			'u1/1700000000000.jpg',
		])
	})

	it('should only delete the old photo AFTER the backend saved the new one', async () => {
		const order: string[] = []
		server.use(
			http.patch('*/api/me', () => {
				order.push('patch')
				return HttpResponse.json({ id: 'u1', avatarUrl: NEW_URL })
			}),
		)
		storageBucketMock.list.mockResolvedValue({
			data: [{ name: '1.jpg' }],
			error: null,
		})
		storageBucketMock.remove.mockImplementation(async () => {
			order.push('remove')
			return { data: [], error: null }
		})
		const { wrapper } = setup()
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })

		await act(() => result.current.mutateAsync(png()))

		expect(order).toEqual(['patch', 'remove'])
	})

	it('should refetch /api/me when the profile was not in the cache yet', async () => {
		const { queryClient, wrapper } = setup()
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })
		const spy = vi.spyOn(queryClient, 'invalidateQueries')

		await act(() => result.current.mutateAsync(png()))

		expect(spy).toHaveBeenCalledWith({ queryKey: ['me', 'u1'] })
	})

	it('should reject a wrong type or size without touching storage or backend', async () => {
		const { wrapper } = setup()
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })

		await act(async () => {
			await result.current
				.mutateAsync(new File(['x'], 'a.gif', { type: 'image/gif' }))
				.catch(() => {})
		})
		await waitFor(() => expect(result.current.error?.code).toBe('INVALID_TYPE'))

		await act(async () => {
			await result.current.mutateAsync(png(8 * 1024 * 1024 + 1)).catch(() => {})
		})
		await waitFor(() => expect(result.current.error?.code).toBe('TOO_LARGE'))

		expect(storageBucketMock.upload).not.toHaveBeenCalled()
	})

	it('should not call the backend when the storage upload fails', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		storageBucketMock.upload.mockResolvedValue({
			data: null,
			error: Object.assign(new Error('Bucket not found'), { status: 404 }),
		})
		let patched = false
		server.use(
			http.patch('*/api/me', () => {
				patched = true
				return HttpResponse.json({})
			}),
		)
		const { queryClient, wrapper } = setup()
		queryClient.setQueryData(['me', 'u1'], meFixture)
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })

		await act(async () => {
			await result.current.mutateAsync(png()).catch(() => {})
		})

		await waitFor(() =>
			expect(result.current.error?.code).toBe('STORAGE_UNAVAILABLE'),
		)
		expect(patched).toBe(false)
		expect(queryClient.getQueryData(['me', 'u1'])).toEqual(meFixture)
	})

	it('should undo the upload and keep the old photo when the backend refuses', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		server.use(
			http.patch('*/api/me', () =>
				HttpResponse.json(
					{ error: { code: 'INVALID_INPUT', message: 'recusada' } },
					{ status: 400 },
				),
			),
		)
		storageBucketMock.list.mockResolvedValue({
			data: [{ name: '1700000000000.jpg' }],
			error: null,
		})
		const { queryClient, wrapper } = setup()
		queryClient.setQueryData(['me', 'u1'], {
			...meFixture,
			avatarUrl: 'https://old',
		})
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })

		await act(async () => {
			await result.current.mutateAsync(png()).catch(() => {})
		})

		await waitFor(() => expect(result.current.error?.code).toBe('SAVE_FAILED'))
		// só a recém-enviada é desfeita; a antiga (ainda válida) não é tocada
		expect(storageBucketMock.remove).toHaveBeenCalledTimes(1)
		expect(storageBucketMock.remove).toHaveBeenCalledWith([
			'u1/1733850000000.png',
		])
		expect(storageBucketMock.list).not.toHaveBeenCalled()
		expect(queryClient.getQueryData(['me', 'u1'])).toEqual({
			...meFixture,
			avatarUrl: 'https://old',
		})
	})

	it.each([
		[429, 'RATE_LIMITED'],
		[503, 'SERVER_ERROR'],
	])('should report a %i from the backend as %s and undo the upload', async (status, code) => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		server.use(
			http.patch('*/api/me', () =>
				HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status }),
			),
		)
		const { wrapper } = setup()
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })

		await act(async () => {
			await result.current.mutateAsync(png()).catch(() => {})
		})

		await waitFor(() => expect(result.current.error?.code).toBe(code))
		expect(storageBucketMock.remove).toHaveBeenCalledWith([
			'u1/1733850000000.png',
		])
	})

	it('should report NETWORK when the backend cannot be reached', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		server.use(http.patch('*/api/me', () => HttpResponse.error()))
		const { wrapper } = setup()
		const { result } = renderHook(() => useAvatarUpload(), { wrapper })

		await act(async () => {
			await result.current.mutateAsync(png()).catch(() => {})
		})

		await waitFor(() => expect(result.current.error?.code).toBe('NETWORK'))
	})
})
