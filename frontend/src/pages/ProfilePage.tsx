import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import Skeleton from '@/components/ui/Skeleton'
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
	const { data, isPending, isError, refetch, isRefetching } = useMe()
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

	return (
		<section className='flex flex-col mx-auto w-full max-w-96 gap-lg px-md py-xl'>
			<header className='flex flex-col gap-xs'>
				<h1 className='text-2xl font-semibold text-ink'>Perfil</h1>
				<p className='text-sm text-ink-2'>
					Os dados da sua conta no TCGMarket.
				</p>
			</header>

			{isPending && (
				<div className='flex flex-col gap-md'>
					<Skeleton className='h-10 w-full' />
					<Skeleton className='h-10 w-full' />
					<Skeleton className='h-10 w-full' />
				</div>
			)}

			{isError && (
				<div className='flex flex-col items-start gap-sm'>
					<p className='text-sm text-ink'>
						Não foi possível carregar seu perfil.
					</p>
					<Button
						variant='outline'
						disabled={isRefetching}
						onClick={() => refetch()}
					>
						Tentar novamente
					</Button>
				</div>
			)}

			{data && (
				<dl className='flex flex-col gap-md'>
					<ProfileRow label='Nome'>{data.name ?? 'Não informado'}</ProfileRow>
					<ProfileRow label='E-mail'>{user?.email}</ProfileRow>
					<ProfileRow label='Cartas favoritas'>
						{data.favoritesCount}
					</ProfileRow>
				</dl>
			)}

			<div className='flex flex-col gap-sm'>
				<Button
					variant='outline'
					disabled={signingOut}
					onClick={handleSignOut}
					className='gap-sm'
				>
					<LogOut className='size-4' aria-hidden='true' />
					Sair
				</Button>
				{signOutFailed && (
					<p role='alert' className='text-sm text-destructive'>
						Não foi possível sair agora. Tente novamente.
					</p>
				)}
			</div>
		</section>
	)
}

export default ProfilePage
