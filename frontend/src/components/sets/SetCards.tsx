import { useState } from 'react'
import CardGrid from '@/components/cards/CardGrid'
import { FilterPills, SortPill } from '@/components/filters/FilterBar'
import SetHeader from '@/components/sets/SetHeader'
import type { SelectableFilters } from '@/types/filters'
import type { YgoSet } from '@/types/set'

interface SetCardsProps {
	set: YgoSet
	onClear: () => void
}

// Cabeçalho da coleção + filtros/ordenação + cartas de UMA coleção. Os filtros moram aqui,
// no estado local, e quem usa passa `key={set.set_name}`: trocar de coleção remonta o bloco
// e recomeça limpo (combinar o filtro de uma coleção com outra costuma devolver "nenhuma carta").
const SetCards = ({ set, onClear }: SetCardsProps) => {
	const [filters, setFilters] = useState<SelectableFilters>({})

	return (
		<>
			<SetHeader
				set={set}
				onClear={onClear}
				filters={<FilterPills filters={filters} onChange={setFilters} />}
				sort={<SortPill filters={filters} onChange={setFilters} />}
			/>
			<div className='flex flex-1 min-h-0 overflow-hidden'>
				{/* O cardset é o nome da coleção, a chave da API (os códigos se repetem) */}
				<CardGrid filters={{ ...filters, cardset: set.set_name }} />
			</div>
		</>
	)
}

export default SetCards
