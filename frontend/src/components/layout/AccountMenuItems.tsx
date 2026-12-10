import { Link } from '@tanstack/react-router'
import { Heart, LogIn, LogOut, User, UserPlus } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useDisplayName } from '@/hooks/useDisplayName'
import {
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
} from '../ui/dropdown-menu'
import UserAvatar from './UserAvatar'

const itemClass = 'min-h-10 gap-sm px-3 text-sm text-ink cursor-pointer'

// Seção da conta compartilhada entre o UserMenu (desktop) e o MobileMenu.
// Precisa ser renderizada dentro de um DropdownMenuContent.
const AccountMenuItems = () => {
	const { isAuthenticated, user, signOut } = useAuth()
	const displayName = useDisplayName()

	const handleSignOut = () => {
		// Ainda não há feedback visual para falha ao sair; isto só evita uma
		// promise rejeitada solta.
		signOut().catch((error) => console.error('Falha ao sair', error))
	}

	return (
		<>
			{isAuthenticated ? (
				<DropdownMenuLabel className='flex items-center gap-sm px-3 py-sm'>
					<UserAvatar className='size-10 shrink-0 border border-primary-hover' />
					{/* min-w-0: sem isso um e-mail longo estica o menu em vez de truncar. */}
					<span className='flex min-w-0 flex-col'>
						<span className='truncate text-base font-medium text-ink'>
							{displayName ?? user?.email}
						</span>
						{displayName && (
							<span className='truncate text-sm font-normal text-ink-2'>
								{user?.email}
							</span>
						)}
					</span>
				</DropdownMenuLabel>
			) : (
				<DropdownMenuLabel className='flex flex-col gap-2xs px-3 py-sm'>
					<span className='text-[0.75rem] font-medium uppercase tracking-widest text-ink-2'>
						Conta de Duelista
					</span>
					<span className='text-base font-medium text-ink'>
						Bem-vindo ao TCGMarket
					</span>
				</DropdownMenuLabel>
			)}

			<DropdownMenuSeparator />

			{isAuthenticated ? (
				<>
					<DropdownMenuGroup>
						<DropdownMenuItem asChild className={itemClass}>
							<Link to='/profile'>
								<User className='size-4 text-ink-2' aria-hidden='true' />
								Meu perfil
							</Link>
						</DropdownMenuItem>
						<DropdownMenuItem asChild className={itemClass}>
							<Link to='/favorites'>
								<Heart className='size-4 text-ink-2' aria-hidden='true' />
								Meus favoritos
							</Link>
						</DropdownMenuItem>
					</DropdownMenuGroup>

					<DropdownMenuSeparator />

					<DropdownMenuGroup>
						<DropdownMenuItem onClick={handleSignOut} className={itemClass}>
							<LogOut className='size-4 text-ink-2' aria-hidden='true' />
							Sair
						</DropdownMenuItem>
					</DropdownMenuGroup>
				</>
			) : (
				<DropdownMenuGroup>
					<DropdownMenuItem asChild className={itemClass}>
						<Link to='/login'>
							<LogIn className='size-4 text-ink-2' aria-hidden='true' />
							Fazer Login
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild className={itemClass}>
						<Link to='/signup'>
							<UserPlus className='size-4 text-ink-2' aria-hidden='true' />
							Criar nova conta
						</Link>
					</DropdownMenuItem>
				</DropdownMenuGroup>
			)}
		</>
	)
}

export default AccountMenuItems
