import type { ReactNode } from 'react'
import type { YgoSet } from '@/types/set'

interface SetHeaderProps {
	set: YgoSet
	onClear: () => void
	// Pílulas de filtro: ficam logo à direita do nome
	filters?: ReactNode
	// Ordenação: fica à esquerda do "Trocar coleção", na ponta direita
	sort?: ReactNode
}

const SetHeader = ({ set, onClear, filters, sort }: SetHeaderProps) => {
	const year = set.tcg_date?.slice(0, 4)

	return (
		// Uma linha quando cabe; quando não, os filtros descem para a linha de baixo.
		<header className='flex flex-wrap items-center gap-md'>
			<div className='flex flex-col gap-2xs'>
				<h2 className='font-display text-xl font-semibold text-balance text-ink wrap-anywhere'>
					{set.set_name}
				</h2>
				<p className='text-sm text-ink-2'>
					{set.set_code} · {set.num_of_cards} cartas
					{year && ` · ${year}`}
				</p>
			</div>
			{filters && (
				<div
					role='group'
					aria-label='Filtros'
					className='flex min-w-0 grow flex-wrap items-center gap-xs'
				>
					{filters}
				</div>
			)}
			<div className='ml-auto flex shrink-0 items-center gap-sm'>
				{sort}
				<button
					type='button'
					onClick={onClear}
					className='inline-flex h-10 cursor-pointer items-center rounded-pill border border-rule bg-paper-2 px-md text-sm text-ink transition-colors duration-(--dur-short) hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
				>
					Trocar coleção
				</button>
			</div>
		</header>
	)
}

export default SetHeader
