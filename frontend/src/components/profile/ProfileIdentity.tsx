import { BadgeCheck, LogOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import Skeleton from '@/components/ui/Skeleton'
import {
	formatMemberSince,
	getInitials,
	PROVIDER_LABELS,
} from '@/lib/profileFormat'
import type { AuthUser } from '@/types/auth'

interface ProfileIdentityProps {
	user: AuthUser
	/** Nome do perfil: `undefined` enquanto carrega, `null` se a conta não tem nome. */
	name: string | null | undefined
	onSignOut: () => void
	signingOut: boolean
	signOutFailed: boolean
	/** Avisos que pertencem ao cartão (ex.: falha ao carregar o perfil). */
	children?: ReactNode
}

const chipClass =
	'inline-flex items-center gap-2xs rounded-pill bg-paper-3 px-sm py-2xs text-sm text-ink-2'

const ProfileIdentity = ({
	user,
	name,
	onSignOut,
	signingOut,
	signOutFailed,
	children,
}: ProfileIdentityProps) => {
	const provider = user.provider ? PROVIDER_LABELS[user.provider] : null
	const memberSince = formatMemberSince(user.createdAt)
	const hasBadges = user.emailVerified === true || provider !== null

	return (
		<div className='flex flex-col gap-md rounded-card border border-rule bg-panel p-lg'>
			<div className='flex items-center gap-md lg:flex-col lg:items-start'>
				<Avatar className='size-20 border border-primary-hover shadow-glow-brand'>
					{/* no-referrer: o host da foto (Google) não precisa saber de que página ela foi pedida. */}
					<AvatarImage
						src={user.avatarUrl ?? undefined}
						alt=''
						referrerPolicy='no-referrer'
					/>
					<AvatarFallback className='bg-transparent text-lg font-semibold text-ink'>
						{/* Sem nome ainda: sem iniciais, para não trocarem de letra quando o nome chegar. */}
						{name === undefined ? '' : getInitials(name ?? user.email)}
					</AvatarFallback>
				</Avatar>

				<div className='flex min-w-0 flex-col gap-2xs'>
					{name === undefined ? (
						<Skeleton className='h-8 w-48' />
					) : (
						<h1 className='wrap-break-word text-xl font-semibold text-ink'>
							{name ?? 'Nome não informado'}
						</h1>
					)}
					<p className='truncate text-sm text-ink-2'>{user.email}</p>
				</div>
			</div>

			{children}

			{hasBadges && (
				<ul className='flex flex-wrap items-center gap-xs'>
					{user.emailVerified === true && (
						<li className={chipClass}>
							<BadgeCheck className='size-4 text-success' aria-hidden='true' />
							E-mail verificado
						</li>
					)}
					{provider && <li className={chipClass}>{provider}</li>}
				</ul>
			)}

			{memberSince && (
				<p className='text-sm text-ink-2'>Membro desde {memberSince}</p>
			)}

			<div className='flex flex-col gap-sm border-t border-rule pt-md'>
				<Button
					variant='outline'
					disabled={signingOut}
					onClick={onSignOut}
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
		</div>
	)
}

export default ProfileIdentity
