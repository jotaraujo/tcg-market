import CardSkeleton from '@/components/cards/CardSkeleton'
import CardTile, { CARD_GRID_CLASSES } from '@/components/cards/CardTile'
import ErrorState from '@/components/ui/ErrorState'
import { useBanlistCards } from '@/hooks/useBanlistCards'
import { useExchange } from '@/hooks/useExchange'
import { useIncrementalList } from '@/hooks/useIncrementalList'
import { useIntersectionObserver } from '@/hooks/useIntersectionObserver'
import type { BanFormat } from '@/lib/banlist'
import type { BanStatus, CardApiResponse } from '@/types/card'
import type { CardFilters, SortOrder } from '@/types/filters'

interface BanlistGridProps {
	format: BanFormat
	filters: Omit<CardFilters, 'num' | 'offset' | 'banlist'>
	status?: BanStatus
	banOrder?: SortOrder
}

// Cartas da primeira dobra carregam a imagem na hora; o resto fica lazy.
const PRIORITY_COUNT = 6
const SKELETON_COUNT = 12

interface BanlistCardListProps {
	cards: CardApiResponse['data']
	format: BanFormat
	rate?: number
}

// A banlist inteira já está na memória (uma chamada): o que cresce, em lotes conforme a
// pessoa rola, é só quanto dela vira elemento no DOM.
const BanlistCardList = ({ cards, format, rate }: BanlistCardListProps) => {
	const { visible, hasMore, loadMore } = useIncrementalList(cards)
	const sentinelRef = useIntersectionObserver({
		onIntersect: loadMore,
		enabled: hasMore,
	})

	return (
		<div className='flex-1 min-h-0 overflow-y-auto'>
			<ul className={`${CARD_GRID_CLASSES} mt-xs`}>
				{visible.map((card, index) => (
					<CardTile
						key={card.id}
						card={card}
						rate={rate}
						priority={index < PRIORITY_COUNT}
						banFormat={format}
					/>
				))}
			</ul>
			{/* A key muda a cada lote: o sentinel é recriado e o observer reavalia se ele ainda
			    está visível. Sem isso, um lote que não empurra o sentinel para fora da tela
			    deixaria o scroll travado. */}
			{hasMore && (
				<div
					key={visible.length}
					ref={sentinelRef}
					data-testid='load-more-sentinel'
					className='h-xs'
				/>
			)}
			<p role='status' className='py-5xl text-center text-prose text-ink-3'>
				{!hasMore && `Fim da lista · ${cards.length} cartas`}
			</p>
		</div>
	)
}

const BanlistGrid = ({
	format,
	filters,
	status,
	banOrder,
}: BanlistGridProps) => {
	const {
		data: cards,
		isLoading,
		isError,
		error,
		refetch,
		isFetching,
	} = useBanlistCards({ format, filters, status, banOrder })
	const { data: rate, isPending: ratePending } = useExchange()

	if (isLoading || ratePending) {
		return (
			<div
				className='flex-1 min-h-0 overflow-y-auto'
				aria-busy='true'
				aria-label='Carregando cartas'
			>
				<div className={`${CARD_GRID_CLASSES} mt-xs`}>
					{Array.from({ length: SKELETON_COUNT }).map((_, index) => (
						<CardSkeleton key={index} />
					))}
				</div>
			</div>
		)
	}

	if (isError) {
		return (
			<div className='flex-1 min-h-0 overflow-y-auto flex items-center justify-center'>
				<ErrorState
					message={error?.message ?? 'Algo deu errado ao buscar as cartas.'}
					onRetry={refetch}
					isRetrying={isFetching}
				/>
			</div>
		)
	}

	if (!cards || cards.length === 0) {
		return (
			<div className='flex-1 flex flex-col items-center justify-center gap-xs p-xl text-center'>
				<p className='text-base font-medium text-ink'>
					Nenhuma carta encontrada.
				</p>
				<p className='text-prose text-text-foreground'>
					Tente outro filtro ou limpe a busca.
				</p>
			</div>
		)
	}

	// A key reinicia a lista no 1º lote sempre que algo que a muda é trocado.
	const listKey = JSON.stringify([format, filters, status, banOrder])

	return (
		<BanlistCardList key={listKey} cards={cards} format={format} rate={rate} />
	)
}

export default BanlistGrid
