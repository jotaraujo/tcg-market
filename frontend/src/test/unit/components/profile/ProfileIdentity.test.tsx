import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProfileIdentity from '@/components/profile/ProfileIdentity'
import type { AuthUser } from '@/types/auth'

const ana: AuthUser = { id: 'u1', email: 'ana@exemplo.com', name: 'Ana Souza' }

type Props = Partial<React.ComponentProps<typeof ProfileIdentity>>

const setup = (props: Props = {}) => {
	const onSignOut = props.onSignOut ?? vi.fn()
	render(
		<ProfileIdentity
			user={ana}
			name='Ana Souza'
			onSignOut={onSignOut}
			signingOut={false}
			signOutFailed={false}
			{...props}
		/>,
	)
	return { onSignOut }
}

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('ProfileIdentity', () => {
	it('should show the name as the page heading and the email', () => {
		setup()

		expect(
			screen.getByRole('heading', { level: 1, name: 'Ana Souza' }),
		).toBeInTheDocument()
		expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument()
	})

	it('should say so when the account has no name', () => {
		setup({ name: null })

		expect(
			screen.getByRole('heading', { level: 1, name: /nome não informado/i }),
		).toBeInTheDocument()
	})

	it('should show a placeholder instead of the heading while the name loads', () => {
		setup({ name: undefined })

		expect(screen.getByTestId('skeleton')).toBeInTheDocument()
		expect(screen.queryByRole('heading')).not.toBeInTheDocument()
	})

	describe('avatar', () => {
		it('should show the initials when there is no photo', () => {
			setup()

			expect(screen.getByText('AS')).toBeInTheDocument()
		})

		it('should take the initials from the email when the account has no name', () => {
			setup({ name: null })

			expect(screen.getByText('AN')).toBeInTheDocument()
		})

		it('should show no initials while the name loads, so they do not change afterwards', () => {
			setup({ name: undefined })

			expect(screen.queryByText('AN')).not.toBeInTheDocument()
		})

		it('should show the photo without sending the page address to the image host', async () => {
			// O Radix só renderiza o <img> depois de a imagem carregar, e o jsdom nunca
			// dispara esse evento: este Image falso carrega na hora.
			class LoadedImage extends EventTarget {
				referrerPolicy = ''
				crossOrigin = ''
				complete = false
				naturalWidth = 0
				set src(_value: string) {
					queueMicrotask(() => {
						// O Radix só considera "carregada" uma imagem completa e com largura.
						this.complete = true
						this.naturalWidth = 1
						this.dispatchEvent(new Event('load'))
					})
				}
			}
			vi.stubGlobal('Image', LoadedImage)

			setup({
				user: { ...ana, avatarUrl: 'https://lh3.googleusercontent.com/a/ana' },
			})

			// alt="" faz da foto algo decorativo (o nome está ao lado), sem papel "img".
			await waitFor(() => expect(document.querySelector('img')).not.toBeNull())
			const photo = document.querySelector('img') as HTMLImageElement
			expect(photo).toHaveAttribute(
				'src',
				'https://lh3.googleusercontent.com/a/ana',
			)
			expect(photo).toHaveAttribute('referrerpolicy', 'no-referrer')
		})
	})

	describe('account details', () => {
		it('should show the verified badge only when the email is verified', () => {
			setup({ user: { ...ana, emailVerified: true } })

			expect(screen.getByText(/e-mail verificado/i)).toBeInTheDocument()
		})

		it.each([[false], [undefined]])(
			'should not claim the email is verified when emailVerified is %s',
			(emailVerified) => {
				// Com um provedor a lista de selos existe: sem ele, o teste passaria por a lista sumir.
				setup({ user: { ...ana, emailVerified, provider: 'google' } })

				expect(screen.queryByText(/e-mail verificado/i)).not.toBeInTheDocument()
			},
		)

		it.each([
			['google', 'Google'],
			['email', 'E-mail e senha'],
		] as const)('should name the %s sign-in method', (provider, label) => {
			setup({ user: { ...ana, provider } })

			expect(screen.getByText(label)).toBeInTheDocument()
		})

		it.each([[null], [undefined]])(
			'should not show a sign-in method when the provider is %s',
			(provider) => {
				setup({ user: { ...ana, provider } })

				expect(screen.queryByText('Google')).not.toBeInTheDocument()
				expect(screen.queryByText('E-mail e senha')).not.toBeInTheDocument()
			},
		)

		it('should show since when the user is a member', () => {
			setup({ user: { ...ana, createdAt: '2026-03-15T12:00:00Z' } })

			expect(screen.getByText(/membro desde mar\.? de 2026/i)).toBeInTheDocument()
		})

		it('should not show the member-since line without a creation date', () => {
			setup()

			expect(screen.queryByText(/membro desde/i)).not.toBeInTheDocument()
		})
	})

	describe('sign out', () => {
		it('should call onSignOut when clicking "Sair"', async () => {
			const user = userEvent.setup()
			const { onSignOut } = setup()

			await user.click(screen.getByRole('button', { name: /^sair$/i }))

			expect(onSignOut).toHaveBeenCalledTimes(1)
		})

		it('should disable "Sair" while signing out', () => {
			setup({ signingOut: true })

			expect(screen.getByRole('button', { name: /^sair$/i })).toBeDisabled()
		})

		it('should warn when signing out failed', () => {
			setup({ signOutFailed: true })

			expect(screen.getByRole('alert')).toHaveTextContent(
				/não foi possível sair/i,
			)
		})

		it('should not warn when nothing failed', () => {
			setup()

			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		})
	})

	it('should render a notice passed as children', () => {
		setup({ children: <p>aviso de teste</p> })

		expect(screen.getByText('aviso de teste')).toBeInTheDocument()
	})
})
