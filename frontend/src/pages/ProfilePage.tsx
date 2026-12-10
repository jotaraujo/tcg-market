import { useState } from 'react'
import PageContainer from '@/components/layout/PageContainer'
import AvatarCropDialog from '@/components/profile/AvatarCropDialog'
import ProfileFavorites from '@/components/profile/ProfileFavorites'
import ProfileIdentity from '@/components/profile/ProfileIdentity'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { useAvatarChange } from '@/hooks/useAvatarChange'
import { useAvatarUrl } from '@/hooks/useAvatarUrl'
import { useMe } from '@/hooks/useMe'
import { useUpdateNickname } from '@/hooks/useUpdateNickname'

const ProfilePage = () => {
	const { user, signOut } = useAuth()
	const me = useMe()
	const avatarUrl = useAvatarUrl()
	const avatar = useAvatarChange()
	const nickname = useUpdateNickname()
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
		// Desde `lg` a página preenche o espaço entre o header e o rodapé (`lg:flex-1`) em vez de
		// crescer com o conteúdo: assim o rodapé aparece sem rolar a página e só a lista de
		// favoritas rola (ver ProfileFavoritesList).
		<PageContainer className='flex flex-col py-xl lg:flex-1 lg:py-lg'>
			{/* min-w-0: sem isso o conteúdo largo de uma coluna estica a grade. */}
			<div className='grid gap-lg lg:flex-1 lg:grid-cols-12'>
				<div className='min-w-0 self-start lg:col-span-4'>
					<ProfileIdentity
						user={user}
						name={name}
						onSignOut={handleSignOut}
						signingOut={signingOut}
						signOutFailed={signOutFailed}
						avatarUrl={avatarUrl}
						onAvatarSelect={avatar.select}
						avatarUploading={avatar.uploading}
						avatarError={avatar.error}
						avatarUpdated={avatar.updated}
						onNicknameSave={async (value) => {
							await nickname.mutateAsync(value)
						}}
					>
						{me.isError && (
							<div className='flex flex-col items-start gap-sm'>
								<p className='text-prose text-ink'>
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
				</div>

				<div className='min-w-0 lg:col-span-8 lg:min-h-0'>
					<ProfileFavorites />
				</div>
			</div>
			<AvatarCropDialog
				file={avatar.pending}
				onCancel={avatar.cancel}
				onConfirm={avatar.confirm}
			/>
		</PageContainer>
	)
}

export default ProfilePage
