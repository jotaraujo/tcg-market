import { Link } from '@tanstack/react-router'
import CardSkeleton from '@/components/cards/CardSkeleton'
import ErrorState from '@/components/ui/ErrorState'
import Skeleton from '@/components/ui/Skeleton'
import { useExchange } from '@/hooks/useExchange'
import { useFavoriteCards } from '@/hooks/useFavoriteCards'
import { summarizeFavoritesValue } from '@/lib/portfolio'
import ProfileFavoritesList, {
	FAVORITES_LIST_CLASSES,
	FAVORITES_TILE_CLASSES,
} from './ProfileFavoritesList'
import ProfileValue from './ProfileValue'

const SKELETON_COUNT = 6

// Mesmas dimensões do conteúdo (bloco de valor + título + cartas): sem layout shift.
const ProfileFavoritesSkeleton = () => (
	<div
		aria-busy='true'
		aria-label='Carregando favoritos'
		className='flex flex-col gap-xl'
	>
		<Skeleton className='h-40 w-full rounded-card' />
		<div className='flex flex-col gap-md'>
			<Skeleton className='h-7 w-40' />
			<div className={FAVORITES_LIST_CLASSES}>
				{Array.from({ length: SKELETON_COUNT }).map((_, index) => (
					<div key={index} className={FAVORITES_TILE_CLASSES}>
						<CardSkeleton />
					</div>
				))}
			</div>
		</div>
	</div>
)

// Valor dos favoritos + todas as cartas. Usa a mesma busca da página de favoritos
// (mesma queryKey), então não gasta uma chamada a mais.
const ProfileFavorites = () => {
	const { favorites, cards, ids } = useFavoriteCards()
	const exchange = useExchange()

	if (favorites.isPending) return <ProfileFavoritesSkeleton />

	if (favorites.isError) {
		return (
			<ErrorState
				message='Não foi possível carregar seus favoritos.'
				onRetry={() => favorites.refetch()}
				isRetrying={favorites.isRefetching}
			/>
		)
	}

	if (ids.length === 0) {
		return (
			<div className='flex flex-col items-center gap-sm rounded-card border border-rule bg-panel p-lg py-3xl text-center'>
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
	}

	if (cards.isError) {
		return (
			<ErrorState
				message='Não foi possível carregar as cartas favoritadas.'
				onRetry={() => cards.refetch()}
				isRetrying={cards.isRefetching}
			/>
		)
	}

	// Como o grid de cartas: espera o câmbio para não trocar de moeda na frente do usuário.
	if (cards.isPending || !cards.data || exchange.isPending) {
		return <ProfileFavoritesSkeleton />
	}

	if (cards.data.length === 0) {
		// Há ids, mas a YGOPRODECK não conhece nenhum deles.
		return (
			<p className='py-3xl text-center text-prose text-ink-2'>
				Não encontramos os dados das suas cartas favoritadas.
			</p>
		)
	}

	return (
		// Desde `lg` a coluna ocupa a altura da grade e a lista (que rola sozinha) fica com o que sobra.
		<div className='flex flex-col gap-xl lg:h-full lg:gap-md'>
			<ProfileValue
				value={summarizeFavoritesValue(cards.data)}
				rate={exchange.data}
			/>
			<ProfileFavoritesList
				// fetchCardsByIds já devolve na ordem dos ids: o mais recente vem primeiro.
				cards={cards.data}
				rate={exchange.data}
			/>
		</div>
	)
}

export default ProfileFavorites
