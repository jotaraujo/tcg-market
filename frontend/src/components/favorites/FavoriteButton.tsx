import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useFavoriteToggle } from '@/hooks/useFavorites'
import { cn } from '@/lib/utils'

interface FavoriteButtonProps {
	cardId: string
	// Entra no nome acessível: com dezenas de botões na tela, "Favoritar carta" repetido
	// não diz qual é qual.
	cardName?: string
	// Posicionamento fica com quem usa (no grid é absoluto, sobre a arte).
	className?: string
}

const GENERIC_ERROR = 'Não foi possível atualizar seus favoritos.'

const FavoriteButton = ({
	cardId,
	cardName,
	className,
}: FavoriteButtonProps) => {
	const { status } = useAuth()
	const { isFavorite, error, toggle } = useFavoriteToggle(cardId)
	const navigate = useNavigate()
	const currentHref = useRouterState({ select: (state) => state.location.href })

	const handleClick = () => {
		// Só "deslogado de verdade" vai para /login. Enquanto a sessão ainda é lida
		// (status "loading") o clique cai no toggle, que não faz nada sem usuário.
		if (status === 'unauthenticated') {
			void navigate({ to: '/login', search: { redirect: currentHref } })
			return
		}
		toggle()
	}

	// O limite o servidor explica melhor ("Limite de 200…"); o resto é genérico.
	const message =
		error?.code === 'FAVORITES_LIMIT'
			? error.message
			: error
				? GENERIC_ERROR
				: null

	return (
		// `relative` só vale se o chamador não pôs outro `position`: o balão de erro
		// precisa de um pai posicionado.
		<div className={cn('relative', className)}>
			<button
				type='button'
				onClick={handleClick}
				// O nome é fixo e quem diz o estado é o aria-pressed.
				aria-label={cardName ? `Favoritar ${cardName}` : 'Favoritar carta'}
				aria-pressed={isFavorite}
				title={isFavorite ? 'Remover dos favoritos' : 'Favoritar carta'}
				className='grid size-9 cursor-pointer place-items-center rounded-full border border-rule bg-panel/90 text-ink-2 transition-colors duration-(--dur-short) hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
			>
				<Heart
					aria-hidden='true'
					className={cn('size-5', isFavorite && 'fill-current text-brand')}
				/>
			</button>

			{message && (
				<p
					role='alert'
					className='absolute right-0 top-full z-10 mt-xs w-max max-w-48 rounded-input border border-rule bg-panel px-sm py-xs text-xs text-destructive'
				>
					{message}
				</p>
			)}
		</div>
	)
}

export default FavoriteButton
