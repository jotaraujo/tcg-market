import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { useAvatarChange } from '@/hooks/useAvatarChange'
import { AvatarUploadError } from '@/lib/avatarUpload'
import { cropAvatar } from '@/lib/cropAvatar'
import { useAuthStore } from '@/stores/useAuthStore'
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
vi.mock('@/lib/cropAvatar', () => ({ cropAvatar: vi.fn() }))

const area = { x: 1, y: 2, width: 300, height: 300 }
const original = new File(['x'], 'foto.png', { type: 'image/png' })
const cropped = new File(['y'], 'avatar.jpg', { type: 'image/jpeg' })

const wrapper = ({ children }: { children: ReactNode }) => (
	<QueryClientProvider
		client={
			new QueryClient({
				defaultOptions: {
					queries: { retry: false },
					mutations: { retry: false },
				},
			})
		}
	>
		{children}
	</QueryClientProvider>
)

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
	vi.mocked(cropAvatar).mockReset().mockResolvedValue(cropped)
})

describe('useAvatarChange', () => {
	it('should open the crop step with a valid file and send nothing yet', () => {
		const { result } = renderHook(() => useAvatarChange(), { wrapper })

		act(() => result.current.select(original))

		expect(result.current.pending).toBe(original)
		expect(result.current.error).toBeNull()
		expect(storageBucketMock.upload).not.toHaveBeenCalled()
	})

	it.each([
		[
			'wrong type',
			new File(['x'], 'a.gif', { type: 'image/gif' }),
			'INVALID_TYPE',
		],
		[
			'over 8 MB',
			Object.defineProperty(
				new File(['x'], 'a.png', { type: 'image/png' }),
				'size',
				{ value: 8 * 1024 * 1024 + 1 },
			),
			'TOO_LARGE',
		],
	])('should refuse a file with %s before opening the crop step', (_name, file, code) => {
		const { result } = renderHook(() => useAvatarChange(), { wrapper })

		act(() => result.current.select(file))

		expect(result.current.pending).toBeNull()
		expect(result.current.error).toBe(code)
	})

	it('should close the crop step on cancel without cropping or sending', () => {
		const { result } = renderHook(() => useAvatarChange(), { wrapper })
		act(() => result.current.select(original))

		act(() => result.current.cancel())

		expect(result.current.pending).toBeNull()
		expect(cropAvatar).not.toHaveBeenCalled()
		expect(storageBucketMock.upload).not.toHaveBeenCalled()
	})

	it('should crop the ORIGINAL file and upload the cropped JPEG, not the original', async () => {
		let saved: unknown
		server.use(
			http.patch('*/api/me', async ({ request }) => {
				saved = await request.json()
				return HttpResponse.json({ id: 'u1', avatarUrl: 'x' })
			}),
		)
		const { result } = renderHook(() => useAvatarChange(), { wrapper })
		act(() => result.current.select(original))

		await act(() => result.current.confirm(area))

		expect(cropAvatar).toHaveBeenCalledWith(original, area)
		expect(storageBucketMock.upload).toHaveBeenCalledWith(
			expect.stringMatching(/^u1\/\d+\.jpg$/),
			cropped,
			{ contentType: 'image/jpeg', upsert: false },
		)
		await waitFor(() => expect(result.current.updated).toBe(true))
		expect(saved).toEqual({
			avatarUrl: expect.stringMatching(/\/u1\/\d+\.jpg$/),
		})
		expect(result.current.pending).toBeNull()
	})

	it('should close the crop step and explain when cropping fails', async () => {
		vi.mocked(cropAvatar).mockRejectedValue(
			new AvatarUploadError('CROP_FAILED'),
		)
		const { result } = renderHook(() => useAvatarChange(), { wrapper })
		act(() => result.current.select(original))

		await act(() => result.current.confirm(area))

		expect(result.current.pending).toBeNull()
		expect(result.current.error).toBe('CROP_FAILED')
		expect(storageBucketMock.upload).not.toHaveBeenCalled()
	})

	it('should clear the previous error and confirmation when choosing another photo', async () => {
		const { result } = renderHook(() => useAvatarChange(), { wrapper })
		act(() =>
			result.current.select(new File(['x'], 'a.gif', { type: 'image/gif' })),
		)
		expect(result.current.error).toBe('INVALID_TYPE')

		act(() => result.current.select(original))

		expect(result.current.error).toBeNull()
	})

	it('should ignore a confirm when no photo is pending', async () => {
		const { result } = renderHook(() => useAvatarChange(), { wrapper })

		await act(() => result.current.confirm(area))

		expect(cropAvatar).not.toHaveBeenCalled()
	})
})
