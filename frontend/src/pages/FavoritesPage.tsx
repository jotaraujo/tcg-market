import { Link } from '@tanstack/react-router'
import CardSkeleton from '@/components/cards/CardSkeleton'
import CardTile, { CARD_GRID_CLASSES } from '@/components/cards/CardTile'
import PageContainer from '@/components/layout/PageContainer'
import ErrorState from '@/components/ui/ErrorState'
import { useExchange } from '@/hooks/useExchange'
import { useFavoriteCards } from '@/hooks/useFavoriteCards'

const SKELETON_COUNT = 6
// Cartas da primeira dobra carregam a imagem na hora; o resto fica lazy.
const PRIORITY_COUNT = 6

const FavoritesPage = () => {
	const { favorites, cards, ids } = useFavoriteCards()
	const { data: rate } = useExchange()

	const header = (
		<header className='flex flex-col gap-xs'>
			<h1 className='text-2xl font-semibold text-ink'>Favoritos</h1>
			{cards.data && cards.data.length > 0 && (
				<p className='text-prose text-ink-2'>
					{cards.data.length} {cards.data.length === 1 ? 'carta' : 'cartas'}
				</p>
			)}
		</header>
	)

	let content: React.ReactNode

	if (favorites.isPending) {
		content = <FavoritesSkeleton />
	} else if (favorites.isError) {
		content = (
			<ErrorState
				message='Não foi possível carregar seus favoritos.'
				onRetry={() => favorites.refetch()}
				isRetrying={favorites.isRefetching}
			/>
		)
	} else if (ids.length === 0) {
		content = (
			<div className='flex flex-col items-center gap-sm py-5xl text-center'>
				<p className='text-base font-medium text-ink'>
					Nenhuma carta favoritada ainda.
				</p>
				<p className='text-prose text-ink-2'>
					Toque no coração de uma carta para guardá-la aqui.
				</p>
				<Link
					to='/marketplace'
					className='text-sm font-medium text-brand underline'
				>
					Explorar o Marketplace
				</Link>
			</div>
		)
	} else if (cards.isError) {
		content = (
			<ErrorState
				message='Não foi possível carregar as cartas favoritadas.'
				onRetry={() => cards.refetch()}
				isRetrying={cards.isRefetching}
			/>
		)
	} else if (cards.isPending || !cards.data) {
		content = <FavoritesSkeleton />
	} else if (cards.data.length === 0) {
		// Há ids, mas a YGOPRODECK não conhece nenhum deles.
		content = (
			<p className='py-5xl text-center text-prose text-ink-2'>
				Não encontramos os dados das suas cartas favoritadas.
			</p>
		)
	} else {
		content = (
			<ul className={CARD_GRID_CLASSES}>
				{cards.data.map((card, index) => (
					<CardTile
						key={card.id}
						card={card}
						rate={rate}
						priority={index < PRIORITY_COUNT}
					/>
				))}
			</ul>
		)
	}

	return (
		<PageContainer className='flex flex-col gap-lg py-xl'>
			{header}
			{content}
		</PageContainer>
	)
}

const FavoritesSkeleton = () => (
	<div aria-busy='true' aria-label='Carregando favoritos'>
		<div className={CARD_GRID_CLASSES}>
			{Array.from({ length: SKELETON_COUNT }).map((_, index) => (
				<CardSkeleton key={index} />
			))}
		</div>
	</div>
)

export default FavoritesPage
