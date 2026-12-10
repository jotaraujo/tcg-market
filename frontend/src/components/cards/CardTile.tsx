import { Link } from '@tanstack/react-router'
import FavoriteButton from '@/components/favorites/FavoriteButton'
import { type BanFormat, getBanStatus } from '@/lib/banlist'
import { getSetPrinting } from '@/lib/sets'
import { cn } from '@/lib/utils'
import type { CardApiResponse } from '@/types/card'
import CardItem from './CardItem'

// Colunas crescem de forma gradual: o nome da carta precisa de largura para
// ser lido. Compartilhado entre o grid de cartas, o skeleton e a página de favoritos.
export const CARD_GRID_CLASSES =
	'grid grid-cols-2 gap-md sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

interface CardTileProps {
	card: CardApiResponse['data'][number]
	rate?: number
	priority?: boolean
	// Dentro de uma coleção, o detalhe abre na impressão dela.
	cardset?: string
	// Só na página da banlist: mostra o status da carta NESTE formato.
	banFormat?: BanFormat
	className?: string
}

const CardTile = ({
	card,
	rate,
	priority,
	cardset,
	banFormat,
	className,
}: CardTileProps) => (
	// `relative`: o coração é irmão do link (botão dentro de <a> é inválido e o
	// clique navegaria) e fica por cima da arte, no canto.
	<li className={cn('relative', className)}>
		<Link
			to='/card/$id'
			params={{ id: String(card.id) }}
			search={getSetPrinting(card, cardset) ?? {}}
			className='card-link block h-full rounded-card'
		>
			<CardItem
				card={card}
				image={card.card_images[0]}
				rate={rate}
				priority={priority}
				banStatus={banFormat ? getBanStatus(card, banFormat) : null}
			/>
		</Link>
		<FavoriteButton
			cardId={String(card.id)}
			cardName={card.name}
			className='absolute right-sm top-sm'
		/>
	</li>
)

export default CardTile
