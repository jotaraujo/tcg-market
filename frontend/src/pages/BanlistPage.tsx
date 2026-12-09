import { useState } from 'react'
import BanFormatToggle from '@/components/banlist/BanFormatToggle'
import CardGrid from '@/components/cards/CardGrid'
import FilterBar from '@/components/filters/FilterBar'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import type { BanFormat } from '@/lib/banlist'
import type { CardFilters, SelectableFilters } from '@/types/filters'

interface BanlistPageProps {
	// Formato escolhido (vem da URL: /banlist?format=ocg)
	format: BanFormat
	onChangeFormat: (format: BanFormat) => void
}

const BanlistPage = ({ format, onChangeFormat }: BanlistPageProps) => {
	const { term } = useSearchTerm()
	// Mesmos filtros do Marketplace; trocar o formato não os apaga.
	const [filters, setFilters] = useState<SelectableFilters>({})

	// O `banlist` entra na queryKey de useCards: cada formato tem o seu cache.
	const combinedFilters: Omit<CardFilters, 'num' | 'offset'> = {
		...filters,
		fname: term || undefined,
		banlist: format,
	}

	return (
		<section className='flex flex-col gap-lg w-full p-lg'>
			<h1 className='font-display text-2xl font-semibold tracking-tight text-ink'>
				Banlist
			</h1>
			<BanFormatToggle format={format} onChange={onChangeFormat} />
			<FilterBar filters={filters} onChange={setFilters} />
			<div className='flex flex-1 min-h-0 overflow-hidden'>
				<CardGrid filters={combinedFilters} />
			</div>
		</section>
	)
}

export default BanlistPage
