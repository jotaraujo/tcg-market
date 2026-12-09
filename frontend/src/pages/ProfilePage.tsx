import { useState } from 'react'
import ProfileIdentity from '@/components/profile/ProfileIdentity'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { useMe } from '@/hooks/useMe'

interface ProfileRowProps {
	label: string
	children: React.ReactNode
}

const ProfileRow = ({ label, children }: ProfileRowProps) => (
	<div className='flex flex-col gap-2xs'>
		<dt className='text-xs font-medium uppercase tracking-widest text-ink-2'>
			{label}
		</dt>
		<dd className='text-base text-ink'>{children}</dd>
	</div>
)

const ProfilePage = () => {
	const { user, signOut } = useAuth()
	const me = useMe()
	const [signOutFailed, setSignOutFailed] = useState(false)
	const [signingOut, setSigningOut] = useState(false)

	const handleSignOut = async () => {
		setSignOutFailed(false)
		setSigningOut(true)
		try {
			// Em caso de sucesso o SIGNED_OUT limpa o cache e o roteador leva a /login.
			await signOut()
		} catch (error) {
			console.error('Falha ao sair', error)
			setSignOutFailed(true)
			setSigningOut(false)
		}
	}

	// A rota é guardada (requireAuth), então sem usuário não há o que mostrar.
	if (!user) return null

	// O nome do perfil quando chega; até lá, o da sessão. Sem nenhum dos dois,
	// `undefined` = ainda carregando e `null` = a conta não tem nome.
	const name = me.data?.name ?? user.name ?? (me.isPending ? undefined : null)

	return (
		<section className='mx-auto flex w-full max-w-96 flex-col gap-lg px-md py-xl'>
			<ProfileIdentity
				user={user}
				name={name}
				onSignOut={handleSignOut}
				signingOut={signingOut}
				signOutFailed={signOutFailed}
			>
				{me.isError && (
					<div className='flex flex-col items-start gap-sm'>
						<p className='text-sm text-ink'>
							Não foi possível carregar seu perfil.
						</p>
						<Button
							variant='outline'
							disabled={me.isRefetching}
							onClick={() => me.refetch()}
						>
							Tentar novamente
						</Button>
					</div>
				)}
			</ProfileIdentity>

			{/* Provisório: a peça 4 troca isto pelo valor dos favoritos. */}
			{me.data && (
				<dl className='flex flex-col gap-md'>
					<ProfileRow label='Cartas favoritas'>
						{me.data.favoritesCount}
					</ProfileRow>
				</dl>
			)}
		</section>
	)
}

export default ProfilePage
