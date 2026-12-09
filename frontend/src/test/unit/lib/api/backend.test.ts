import { HttpResponse, http } from 'msw'
import { ApiError, apiFetch } from '@/lib/api/backend'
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

const withSession = () =>
	supabaseMock.auth.getSession.mockResolvedValue({
		data: {
			session: { ...sessionOf('u1', 'a@b.co'), access_token: 'token-do-ana' },
		},
		error: null,
	})

beforeEach(() => {
	resetSupabaseMock()
	withSession()
})

describe('apiFetch', () => {
	it('should send the current access token in the Authorization header', async () => {
		let received: string | null = null
		server.use(
			http.get('*/api/ping', ({ request }) => {
				received = request.headers.get('authorization')
				return HttpResponse.json({ ok: true })
			}),
		)

		const result = await apiFetch<{ ok: boolean }>('/api/ping')

		expect(received).toBe('Bearer token-do-ana')
		expect(result).toEqual({ ok: true })
	})

	it('should not let the caller override the Authorization header', async () => {
		let received: string | null = null
		server.use(
			http.get('*/api/ping', ({ request }) => {
				received = request.headers.get('authorization')
				return HttpResponse.json({})
			}),
		)

		await apiFetch('/api/ping', {
			headers: { Authorization: 'Bearer forjado' },
		})

		expect(received).toBe('Bearer token-do-ana')
	})

	it('should send a JSON body with the right content type', async () => {
		let contentType: string | null = null
		let body: unknown = null
		server.use(
			http.post('*/api/echo', async ({ request }) => {
				contentType = request.headers.get('content-type')
				body = await request.json()
				return HttpResponse.json({ cardId: '1' })
			}),
		)

		await apiFetch('/api/echo', {
			method: 'POST',
			body: JSON.stringify({ cardId: '1' }),
		})

		expect(contentType).toBe('application/json')
		expect(body).toEqual({ cardId: '1' })
	})

	it('should resolve undefined on 204 without trying to parse a body', async () => {
		server.use(
			http.delete('*/api/x/1', () => new HttpResponse(null, { status: 204 })),
		)

		await expect(
			apiFetch('/api/x/1', { method: 'DELETE' }),
		).resolves.toBeUndefined()
	})

	it('should reject with ApiError(401) and not call the API when there is no session', async () => {
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session: null },
			error: null,
		})
		const hit = vi.fn()
		server.use(http.get('*/api/ping', () => (hit(), HttpResponse.json({}))))

		await expect(apiFetch('/api/ping')).rejects.toMatchObject({
			name: 'ApiError',
			status: 401,
			code: 'UNAUTHORIZED',
		})
		expect(hit).not.toHaveBeenCalled()
	})

	it('should sign the user out and reject with ApiError(401) when the server answers UNAUTHORIZED', async () => {
		server.use(
			http.get('*/api/ping', () =>
				HttpResponse.json(
					{
						error: {
							code: 'UNAUTHORIZED',
							message: 'Token inválido ou expirado.',
						},
					},
					{ status: 401 },
				),
			),
		)

		const error = await apiFetch('/api/ping').catch((e) => e)

		expect(error).toBeInstanceOf(ApiError)
		expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED' })
		expect(supabaseMock.auth.signOut).toHaveBeenCalledTimes(1)
	})

	it('should still reject with ApiError(401) when signOut itself fails', async () => {
		supabaseMock.auth.signOut.mockResolvedValue({
			error: { message: 'falhou', code: 'unexpected_failure' },
		})
		server.use(
			http.get('*/api/ping', () =>
				HttpResponse.json(
					{ error: { code: 'UNAUTHORIZED', message: 'x' } },
					{ status: 401 },
				),
			),
		)

		await expect(apiFetch('/api/ping')).rejects.toMatchObject({ status: 401 })
	})

	it('should NOT sign out on 503 AUTH_UNAVAILABLE (our failure, not a bad token)', async () => {
		server.use(
			http.get('*/api/ping', () =>
				HttpResponse.json(
					{ error: { code: 'AUTH_UNAVAILABLE', message: 'Auth fora do ar.' } },
					{ status: 503 },
				),
			),
		)

		await expect(apiFetch('/api/ping')).rejects.toMatchObject({
			status: 503,
			code: 'AUTH_UNAVAILABLE',
		})
		expect(supabaseMock.auth.signOut).not.toHaveBeenCalled()
	})

	it('should expose the server code and message of an error response', async () => {
		server.use(
			http.post('*/api/favorites', () =>
				HttpResponse.json(
					{
						error: {
							code: 'FAVORITES_LIMIT',
							message: 'Limite de 200 favoritos atingido.',
						},
					},
					{ status: 409 },
				),
			),
		)

		await expect(
			apiFetch('/api/favorites', { method: 'POST' }),
		).rejects.toMatchObject({
			status: 409,
			code: 'FAVORITES_LIMIT',
			message: 'Limite de 200 favoritos atingido.',
		})
	})

	it('should fall back to code UNKNOWN when the error body is not in the standard format', async () => {
		server.use(
			http.get(
				'*/api/ping',
				() => new HttpResponse('Bad Gateway', { status: 502 }),
			),
		)

		await expect(apiFetch('/api/ping')).rejects.toMatchObject({
			status: 502,
			code: 'UNKNOWN',
		})
	})
})
