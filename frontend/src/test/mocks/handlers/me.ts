import { HttpResponse, http } from 'msw'
import { meFixture } from '../fixtures/me'

// Caminho feliz: exige o Bearer como o backend real. Casos de erro/atraso entram por
// teste com `server.use(...)`.
export const meHandlers = [
	http.get('*/api/me', ({ request }) => {
		if (!request.headers.get('authorization')?.startsWith('Bearer ')) {
			return HttpResponse.json(
				{
					error: {
						code: 'UNAUTHORIZED',
						message: 'Token ausente ou malformado.',
					},
				},
				{ status: 401 },
			)
		}
		return HttpResponse.json(meFixture)
	}),
	http.patch('*/api/me', async ({ request }) => {
		if (!request.headers.get('authorization')?.startsWith('Bearer ')) {
			return HttpResponse.json(
				{
					error: {
						code: 'UNAUTHORIZED',
						message: 'Token ausente ou malformado.',
					},
				},
				{ status: 401 },
			)
		}
		const { avatarUrl } = (await request.json()) as { avatarUrl: string }
		return HttpResponse.json({ id: meFixture.id, avatarUrl })
	}),
]
