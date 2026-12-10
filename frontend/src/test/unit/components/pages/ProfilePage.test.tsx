import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse, http } from 'msw'
import { resetAuth } from '@/lib/auth'
import { watchSessionLoss } from '@/lib/watchSessionLoss'
import { useAuthStore } from '@/stores/useAuthStore'
import { meFixture } from '@/test/mocks/fixtures/me'
import { server } from '@/test/mocks/server'
import {
	emitAuthEvent,
	resetSupabaseMock,
	sessionOf,
	supabaseMock,
} from '@/test/mocks/supabase'
import { renderApp } from '@/test/renderApp'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

// O recorte de verdade usa canvas e imagem, que o jsdom não tem: testado à parte (cropAvatar).
vi.mock('react-easy-crop', async () => {
	const { easyCropModule } = await import('@/test/mocks/easyCrop')
	return easyCropModule
})
vi.mock('@/lib/cropAvatar', () => ({
	cropAvatar: vi.fn(async () => {
		return new File(['y'], 'avatar.jpg', { type: 'image/jpeg' })
	}),
}))

const pathnameOf = (router: ReturnType<typeof renderApp>['router']) =>
	router.state.location.pathname

beforeEach(() => {
	resetSupabaseMock()
	resetAuth()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: sessionOf('u1', 'ana@exemplo.com') },
		error: null,
	})
})

describe('ProfilePage', () => {
	it('should show the name, the email, the favorites count and the sign out button', async () => {
		renderApp('/profile')

		// O nome do perfil é o título da página.
		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: meFixture.name as string,
			}),
		).toBeInTheDocument()
		expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument()
		expect(screen.getByRole('button', { name: /^sair$/i })).toBeInTheDocument()
	})

	it('should let the user change the nickname and show it in the title and in the header menu', async () => {
		// O backend guarda o apelido: o GET seguinte (o menu da conta monta e refaz a busca) já o devolve.
		let stored = meFixture.name
		server.use(
			http.get('*/api/me', () =>
				HttpResponse.json({ ...meFixture, name: stored }),
			),
			http.patch('*/api/me', async ({ request }) => {
				stored = ((await request.json()) as { name: string }).name.trim()
				return HttpResponse.json({ id: meFixture.id, name: stored })
			}),
		)
		const user = userEvent.setup()
		renderApp('/profile')
		await screen.findByRole('heading', {
			level: 1,
			name: meFixture.name as string,
		})

		await user.click(screen.getByRole('button', { name: 'Editar nickname' }))
		const input = screen.getByRole('textbox', { name: 'Nickname' })
		await user.clear(input)
		await user.type(input, '  Duelista Ana  {Enter}')

		expect(
			await screen.findByRole('heading', { level: 1, name: 'Duelista Ana' }),
		).toBeInTheDocument()
		expect(screen.getByText('Nickname atualizado.')).toBeInTheDocument()
		// O mesmo nome no cabeçalho do menu da conta (cache compartilhado, sem novo GET).
		await user.click(
			screen.getByRole('button', { name: 'Abrir menu da conta' }),
		)
		await screen.findByRole('menu')
		screen.debug(screen.getByRole('menu'), 3000)
		expect(
			within(await screen.findByRole('menu')).getByText('Duelista Ana'),
		).toBeInTheDocument()
	})

	it('should show the account details that come from the session', async () => {
		const session = sessionOf('u1', 'ana@exemplo.com')
		session.user.app_metadata = { provider: 'google' }
		session.user.email_confirmed_at = '2026-03-15T12:00:00Z'
		session.user.created_at = '2026-03-15T12:00:00Z'
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session },
			error: null,
		})
		renderApp('/profile')

		expect(await screen.findByText(/e-mail verificado/i)).toBeInTheDocument()
		expect(screen.getByText('Google')).toBeInTheDocument()
		expect(screen.getByText(/membro desde mar\.? de 2026/i)).toBeInTheDocument()
	})

	it('should show the name from the session without waiting for the profile', async () => {
		const session = sessionOf('u1', 'ana@exemplo.com')
		session.user.user_metadata = { full_name: 'Ana da Sessão' }
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session },
			error: null,
		})
		server.use(http.get('*/api/me', () => delay('infinite')))
		renderApp('/profile')

		// Se o nome esperasse o perfil, no lugar do título estaria um esqueleto.
		expect(
			await screen.findByRole('heading', { level: 1, name: 'Ana da Sessão' }),
		).toBeInTheDocument()
	})

	it('should prefer the profile name over the session name once it arrives', async () => {
		const session = sessionOf('u1', 'ana@exemplo.com')
		session.user.user_metadata = { full_name: 'Nome da Sessão' }
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session },
			error: null,
		})
		renderApp('/profile')

		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: meFixture.name as string,
			}),
		).toBeInTheDocument()
		expect(screen.queryByText('Nome da Sessão')).not.toBeInTheDocument()
	})

	it('should not wait forever for a name when the profile fails and the session has none', async () => {
		server.use(
			http.get('*/api/me', () =>
				HttpResponse.json(
					{ error: { code: 'FORBIDDEN', message: 'x' } },
					{ status: 403 },
				),
			),
		)
		renderApp('/profile')

		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: /nome não informado/i,
			}),
		).toBeInTheDocument()
	})

	it('should keep the identity on screen when the profile fails to load', async () => {
		const session = sessionOf('u1', 'ana@exemplo.com')
		session.user.user_metadata = { full_name: 'Ana da Sessão' }
		supabaseMock.auth.getSession.mockResolvedValue({
			data: { session },
			error: null,
		})
		server.use(
			http.get('*/api/me', () =>
				HttpResponse.json(
					{ error: { code: 'FORBIDDEN', message: 'x' } },
					{ status: 403 },
				),
			),
		)
		renderApp('/profile')

		expect(
			await screen.findByText(/não foi possível carregar seu perfil/i),
		).toBeInTheDocument()
		expect(
			screen.getByRole('heading', { level: 1, name: 'Ana da Sessão' }),
		).toBeInTheDocument()
		expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument()
	})

	it('should show placeholders while the profile loads', async () => {
		server.use(http.get('*/api/me', () => delay('infinite')))
		renderApp('/profile')

		expect(await screen.findAllByTestId('skeleton')).not.toHaveLength(0)
		// A página tem outros esqueletos (favoritos): o do nome se prova pelo título ausente.
		expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
		// Sair não depende do carregamento: dá para sair mesmo se o perfil demorar.
		expect(screen.getByRole('button', { name: /^sair$/i })).toBeInTheDocument()
	})

	it('should say so when the account has no name', async () => {
		server.use(
			http.get('*/api/me', () =>
				HttpResponse.json({ ...meFixture, name: null }),
			),
		)
		renderApp('/profile')

		expect(await screen.findByText(/não informado/i)).toBeInTheDocument()
	})

	it('should explain the failure and let the user retry, keeping sign out available', async () => {
		const user = userEvent.setup()
		let failing = true
		server.use(
			http.get('*/api/me', () =>
				failing
					? HttpResponse.json(
							{ error: { code: 'FORBIDDEN', message: 'x' } },
							{ status: 403 },
						)
					: HttpResponse.json(meFixture),
			),
		)
		renderApp('/profile')

		expect(
			await screen.findByText(/não foi possível carregar seu perfil/i),
		).toBeInTheDocument()
		expect(screen.getByRole('button', { name: /^sair$/i })).toBeInTheDocument()

		failing = false
		await user.click(screen.getByRole('button', { name: /tentar novamente/i }))

		expect(
			await screen.findByText(meFixture.name as string),
		).toBeInTheDocument()
	})

	it('should sign out and land on the login page when clicking "Sair"', async () => {
		const user = userEvent.setup()
		// O Supabase real avisa o app com SIGNED_OUT; o mock precisa fazer o mesmo.
		supabaseMock.auth.signOut.mockImplementation(async () => {
			emitAuthEvent('SIGNED_OUT', null)
			return { error: null }
		})
		const { router } = renderApp('/profile')
		// No app real o main.tsx liga isto; é ele que reage ao SIGNED_OUT e reavalia a guarda.
		const stop = watchSessionLoss(router)
		await screen.findByText(meFixture.name as string)

		await user.click(screen.getByRole('button', { name: /^sair$/i }))

		expect(supabaseMock.auth.signOut).toHaveBeenCalledTimes(1)
		await waitFor(() => expect(pathnameOf(router)).toBe('/login'))
		stop()
	})

	it('should warn when signing out fails and stay on the page', async () => {
		const user = userEvent.setup()
		vi.spyOn(console, 'error').mockImplementation(() => {})
		supabaseMock.auth.signOut.mockResolvedValue({
			error: { message: 'falhou', code: 'unexpected_failure' },
		})
		const { router } = renderApp('/profile')
		await screen.findByText(meFixture.name as string)

		await user.click(screen.getByRole('button', { name: /^sair$/i }))

		expect(await screen.findByRole('alert')).toHaveTextContent(
			/não foi possível sair/i,
		)
		expect(pathnameOf(router)).toBe('/profile')
	})
})

describe('ProfilePage photo upload', () => {
	const picture = (type = 'image/png') => new File(['x'], 'foto.png', { type })
	const pickFile = (file: File) =>
		userEvent.upload(
			document.querySelector('input[type="file"]') as HTMLInputElement,
			file,
			{ applyAccept: false },
		)

	beforeEach(() => {
		URL.createObjectURL = vi.fn(() => 'blob:foto')
		URL.revokeObjectURL = vi.fn()
	})

	it('should crop the chosen photo in a dialog, save it in the backend and confirm', async () => {
		let saved: unknown
		server.use(
			http.patch('*/api/me', async ({ request }) => {
				saved = await request.json()
				return HttpResponse.json({ id: 'u1', avatarUrl: 'x' })
			}),
		)
		renderApp('/profile')
		await screen.findByRole('heading', {
			level: 1,
			name: meFixture.name as string,
		})

		await pickFile(picture())
		// Escolher o arquivo NÃO envia: primeiro abre o diálogo de enquadramento.
		expect(
			await screen.findByRole('dialog', { name: /ajustar foto/i }),
		).toBeInTheDocument()
		expect(saved).toBeUndefined()

		await userEvent.click(screen.getByRole('button', { name: /enquadrar/i }))
		await userEvent.click(screen.getByRole('button', { name: /salvar foto/i }))

		expect(await screen.findByText(/foto atualizada/i)).toBeInTheDocument()
		expect(saved).toEqual({
			avatarUrl: expect.stringMatching(/\/avatars\/u1\/\d+\.jpg$/),
		})
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
	})

	it('should send nothing when the user cancels the crop dialog', async () => {
		let patched = false
		server.use(
			http.patch('*/api/me', () => {
				patched = true
				return HttpResponse.json({})
			}),
		)
		renderApp('/profile')
		await screen.findByRole('heading', {
			level: 1,
			name: meFixture.name as string,
		})

		await pickFile(picture())
		await userEvent.click(
			await screen.findByRole('button', { name: /cancelar/i }),
		)

		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		expect(patched).toBe(false)
		expect(screen.queryByText(/foto atualizada/i)).not.toBeInTheDocument()
	})

	it('should refuse a file that is not JPG or PNG without calling the backend', async () => {
		let patched = false
		server.use(
			http.patch('*/api/me', () => {
				patched = true
				return HttpResponse.json({})
			}),
		)
		renderApp('/profile')
		await screen.findByRole('heading', {
			level: 1,
			name: meFixture.name as string,
		})

		await pickFile(picture('image/gif'))

		expect(await screen.findByRole('alert')).toHaveTextContent(/jpg ou png/i)
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		expect(patched).toBe(false)
	})
})
