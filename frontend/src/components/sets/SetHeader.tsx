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
					// Celular: linha própria, de ponta a ponta, que rola na horizontal (como no Mercado e
					// na Banlist). O -mx-1/p-1 dá espaço ao anel de foco; o pr-lg ao fade da ponta.
					className='scrollbar-hide scroll-fade-x -mx-1 flex min-w-0 basis-full grow items-center gap-xs overflow-x-auto p-1 pr-lg md:mx-0 md:basis-auto md:flex-wrap md:overflow-visible md:p-0'
				>
					{filters}
				</div>
			)}
			<div className='flex w-full shrink-0 items-center justify-between gap-sm md:ml-auto md:w-auto'>
				{sort}
				<button
					type='button'
					onClick={onClear}
					className='inline-flex h-11 cursor-pointer items-center rounded-pill border border-rule bg-paper-2 px-md text-sm text-ink transition-colors duration-(--dur-short) hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:h-10'
				>
					Trocar coleção
				</button>
			</div>
		</header>
	)
}

export default SetHeader
