import { User } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useAvatarUrl } from '@/hooks/useAvatarUrl'
import { useDisplayName } from '@/hooks/useDisplayName'
import { getInitials } from '@/lib/profileFormat'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'

/**
 * Foto de quem está logado no header (botão e cabeçalho do menu): foto enviada, ou a do Google,
 * ou as iniciais; deslogado, um ícone. O tamanho vem do `className`.
 */
const UserAvatar = ({ className }: { className?: string }) => {
	const { isAuthenticated, user } = useAuth()
	const avatarUrl = useAvatarUrl()
	const displayName = useDisplayName()

	return (
		<Avatar className={className}>
			{/* no-referrer: o host da foto (Google) não precisa saber de que página ela foi pedida. */}
			<AvatarImage
				src={avatarUrl ?? undefined}
				alt=''
				referrerPolicy='no-referrer'
			/>
			<AvatarFallback className='bg-transparent text-ink'>
				{isAuthenticated ? (
					// Mesmas iniciais do perfil (primeira e última palavra do nome).
					getInitials(displayName ?? user?.email)
				) : (
					<User className='size-4' aria-hidden='true' />
				)}
			</AvatarFallback>
		</Avatar>
	)
}

export default UserAvatar
