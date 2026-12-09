import { Link } from '@tanstack/react-router'
import CardTile from '@/components/cards/CardTile'
import type { CardApiResponse } from '@/types/card'

// Prévia: menos colunas que a página de favoritos, para o nome da carta caber.
export const PREVIEW_GRID_CLASSES = 'grid grid-cols-2 gap-md sm:grid-cols-3'

// Só as 3 primeiras carregam a imagem na hora (as outras 3 ficam abaixo da dobra no celular).
const PRIORITY_COUNT = 3

interface ProfileFavoritesPreviewProps {
	cards: CardApiResponse['data']
	rate?: number
}

const ProfileFavoritesPreview = ({
	cards,
	rate,
}: ProfileFavoritesPreviewProps) => (
	<section aria-labelledby='recent-favorites' className='flex flex-col gap-md'>
		<div className='flex items-baseline justify-between gap-md'>
			<h2 id='recent-favorites' className='text-lg font-semibold text-ink'>
				Últimos favoritos
			</h2>
			<Link
				to='/favorites'
				className='text-sm font-medium text-brand underline'
			>
				Ver todos <span className='sr-only'>os favoritos</span>
			</Link>
		</div>

		<ul className={PREVIEW_GRID_CLASSES}>
			{cards.map((card, index) => (
				<CardTile
					key={card.id}
					card={card}
					rate={rate}
					priority={index < PRIORITY_COUNT}
				/>
			))}
		</ul>
	</section>
)

export default ProfileFavoritesPreview
