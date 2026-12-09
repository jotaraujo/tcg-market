import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { useState } from 'react'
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

const ICON = 'size-5'

// Valores da troca de ícone: escala 0.25→1, opacidade 0→1, blur 4px→0. Em movimento
// reduzido sobra só o fade de opacidade (sem escala nem blur).
const SHOWN = 'scale-100 opacity-100 blur-0'
const HIDDEN =
	'scale-[0.25] opacity-0 blur-[4px] motion-reduce:scale-100 motion-reduce:blur-0'
// Propriedades explícitas (nunca `transition: all`) e curva da skill de polimento.
const SWAP =
	'transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)]'

const GENERIC_ERROR = 'Não foi possível atualizar seus favoritos.'

const FavoriteButton = ({
	cardId,
	cardName,
	className,
}: FavoriteButtonProps) => {
	const { status } = useAuth()
	const { isFavorite, error, toggle } = useFavoriteToggle(cardId)
	const navigate = useNavigate()
	// A animação só liga DEPOIS do primeiro clique: a lista de favoritos chega depois de a
	// página montar e, sem isto, todo coração já favoritado "piscaria" ao carregar.
	const [touched, setTouched] = useState(false)
	const currentHref = useRouterState({ select: (state) => state.location.href })

	const handleClick = () => {
		// Só "deslogado de verdade" vai para /login. Enquanto a sessão ainda é lida
		// (status "loading") o clique cai no toggle, que não faz nada sem usuário.
		if (status === 'unauthenticated') {
			void navigate({ to: '/login', search: { redirect: currentHref } })
			return
		}
		setTouched(true)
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
				// 40px: área mínima de toque em interface densa. Escala 0.96 ao pressionar,
				// em transição (interrompível: soltar no meio volta suave).
				className='grid size-10 cursor-pointer place-items-center rounded-full border border-rule bg-panel/90 text-ink-2 transition-[color,scale] duration-150 ease-out hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96]'
			>
				{/* Dois corações que se cruzam: o de contorno define o tamanho e o preenchido
				    fica por cima (absolute). Nenhum desmonta, então entrada e saída animam. */}
				<span className='relative grid size-5 place-items-center'>
					<Heart
						aria-hidden='true'
						className={cn(ICON, touched && SWAP, isFavorite ? HIDDEN : SHOWN)}
					/>
					<Heart
						aria-hidden='true'
						className={cn(
							ICON,
							'absolute inset-0 fill-current text-brand',
							touched && SWAP,
							isFavorite ? SHOWN : HIDDEN,
						)}
					/>
				</span>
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
