import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import type { ComponentProps } from 'react'
import UserMenu from '@/components/layout/UserMenu'
import { useAuthStore } from '@/stores/useAuthStore'
import { meFixture } from '@/test/mocks/fixtures/me'
import { server } from '@/test/mocks/server'
import {
	resetSupabaseMock,
	sessionOf,
	supabaseMock,
} from '@/test/mocks/supabase'
import { renderWithClient } from '@/test/utils'

// O UserMenu usa o `useAuth`, que chama o Supabase: o cliente real é trocado
// pelo mock, e o signOut real é exercitado contra ele.
vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

// Sem RouterProvider no teste, o Link vira um <a> simples com o mesmo href.
vi.mock('@tanstack/react-router', () => ({
	Link: ({ to, ...props }: ComponentProps<'a'> & { to: string }) => (
		<a href={to} {...props} />
	),
}))

// Com o menu aberto, o Radix esconde o resto da página das queries por role;
// por isso o botão é devolvido daqui, capturado antes do clique.
const openMenu = async () => {
	const user = userEvent.setup()
	renderWithClient(<UserMenu />)
	const trigger = screen.getByRole('button', { name: 'Abrir menu da conta' })
	await user.click(trigger)
	return { user, trigger }
}

describe('UserMenu', () => {
	beforeEach(() => {
		resetSupabaseMock()
		useAuthStore.setState(useAuthStore.getInitialState(), true)
	})

	describe('when logged out', () => {
		beforeEach(() => {
			useAuthStore.getState().setUnauthenticated()
		})

		it('should link "Fazer Login" to /login and "Criar nova conta" to /signup', async () => {
			await openMenu()

			expect(
				screen.getByRole('menuitem', { name: /fazer login/i }),
			).toHaveAttribute('href', '/login')
			expect(
				screen.getByRole('menuitem', { name: /criar nova conta/i }),
			).toHaveAttribute('href', '/signup')
		})

		it('should keep the welcome label and show no account links', async () => {
			await openMenu()

			expect(screen.getByText('Conta de Duelista')).toBeInTheDocument()
			expect(
				screen.queryByRole('menuitem', { name: /meu perfil/i }),
			).not.toBeInTheDocument()
			expect(
				screen.queryByRole('menuitem', { name: /meus favoritos/i }),
			).not.toBeInTheDocument()
		})

		it('should open with the dropdown animation class (enter and exit)', async () => {
			await openMenu()

			expect(screen.getByRole('menu')).toHaveClass('dropdown-pop')
		})

		it('should not show the sign out option', async () => {
			await openMenu()

			expect(
				screen.queryByRole('menuitem', { name: /sair/i }),
			).not.toBeInTheDocument()
		})
	})

	describe('when logged in', () => {
		it('should show the user name and the initials in the avatar', async () => {
			useAuthStore.getState().setAuthenticated({
				id: 'u1',
				email: 'duelista@example.com',
				name: 'Duelista',
			})

			const { trigger } = await openMenu()

			expect(screen.getByText('Duelista')).toBeInTheDocument()
			expect(trigger).toHaveTextContent('DU')
		})

		it('should use the first and last name for the initials, like the profile page', async () => {
			useAuthStore.getState().setAuthenticated({
				id: 'u1',
				email: 'joao@example.com',
				name: 'João Paulo de Araújo',
			})

			const { trigger } = await openMenu()

			expect(trigger).toHaveTextContent('JA')
		})

		it('should show the name with the email below it, next to the avatar', async () => {
			useAuthStore.getState().setAuthenticated({
				id: 'u1',
				email: 'duelista@example.com',
				name: 'Duelista',
			})

			const { trigger } = await openMenu()

			expect(screen.getByText('Duelista')).toBeInTheDocument()
			expect(screen.getByText('duelista@example.com')).toBeInTheDocument()
			// iniciais no botão do header E no cabeçalho do menu
			expect(trigger).toHaveTextContent('DU')
			expect(screen.getAllByText('DU')).toHaveLength(2)
		})

		it('should link to the profile and the favorites, with Sair last', async () => {
			useAuthStore.getState().setAuthenticated({
				id: 'u1',
				email: 'duelista@example.com',
				name: 'Duelista',
			})

			await openMenu()

			expect(
				screen.getByRole('menuitem', { name: /meu perfil/i }),
			).toHaveAttribute('href', '/profile')
			expect(
				screen.getByRole('menuitem', { name: /meus favoritos/i }),
			).toHaveAttribute('href', '/favorites')
			expect(
				screen.getAllByRole('menuitem').map((item) => item.textContent),
			).toEqual(['Meu perfil', 'Meus favoritos', 'Sair'])
		})

		it('should fall back to the email when the user has no name', async () => {
			useAuthStore.getState().setAuthenticated({
				id: 'u1',
				email: 'duelista@example.com',
				name: null,
			})

			await openMenu()

			expect(screen.getByText('duelista@example.com')).toBeInTheDocument()
		})

		it('should sign out through Supabase when clicking "Sair"', async () => {
			useAuthStore.getState().setAuthenticated({
				id: 'u1',
				email: 'duelista@example.com',
				name: 'Duelista',
			})

			const { user } = await openMenu()
			await user.click(screen.getByRole('menuitem', { name: /sair/i }))

			expect(supabaseMock.auth.signOut).toHaveBeenCalledTimes(1)
		})
	})

	describe('photo in the header', () => {
		const UPLOADED = 'https://projeto.supabase.test/storage/avatars/u1/1.png'
		const GOOGLE = 'https://lh3.googleusercontent.com/a/ana'

		// O Radix só renderiza o <img> depois de a imagem carregar, e o jsdom nunca
		// dispara esse evento: este Image falso carrega na hora.
		beforeEach(() => {
			class LoadedImage extends EventTarget {
				referrerPolicy = ''
				crossOrigin = ''
				complete = false
				naturalWidth = 0
				set src(_value: string) {
					queueMicrotask(() => {
						this.complete = true
						this.naturalWidth = 1
						this.dispatchEvent(new Event('load'))
					})
				}
			}
			vi.stubGlobal('Image', LoadedImage)

			supabaseMock.auth.getSession.mockResolvedValue({
				data: { session: sessionOf('u1', 'ana@exemplo.com') },
				error: null,
			})
		})

		afterEach(() => {
			vi.unstubAllGlobals()
		})

		const loginWith = (avatarUrl?: string) =>
			useAuthStore.getState().setAuthenticated({
				id: 'u1',
				email: 'ana@exemplo.com',
				name: 'Ana Souza',
				avatarUrl,
			})
		const photo = () => document.querySelector('img') as HTMLImageElement | null

		it('should show the photo the user uploaded', async () => {
			loginWith()
			server.use(
				http.get('*/api/me', () =>
					HttpResponse.json({ ...meFixture, avatarUrl: UPLOADED }),
				),
			)

			await openMenu()

			await waitFor(() => expect(photo()).toHaveAttribute('src', UPLOADED))
			expect(photo()).toHaveAttribute('referrerpolicy', 'no-referrer')
			// a mesma foto no botão do header e ao lado do nome, dentro do menu
			await waitFor(() =>
				expect(
					[...document.querySelectorAll('img')].map((img) => img.src),
				).toEqual([UPLOADED, UPLOADED]),
			)
		})

		it('should show the Google photo when nothing was uploaded', async () => {
			loginWith(GOOGLE)

			await openMenu()

			await waitFor(() => expect(photo()).toHaveAttribute('src', GOOGLE))
		})

		it('should keep the initials when there is no photo at all', async () => {
			loginWith()

			const { trigger } = await openMenu()

			expect(trigger).toHaveTextContent('AS')
			expect(photo()).toBeNull()
		})
	})
})
