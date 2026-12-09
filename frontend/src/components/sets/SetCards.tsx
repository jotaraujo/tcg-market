import { useState } from 'react'
import CardGrid from '@/components/cards/CardGrid'
import FilterBar from '@/components/filters/FilterBar'
import type { SelectableFilters } from '@/types/filters'

interface SetCardsProps {
	// Nome exato da coleção: é a chave do `cardset` da API (os códigos se repetem)
	setName: string
}

// Filtros e ordenação das cartas de UMA coleção. Os filtros moram aqui, no estado local,
// e quem usa passa `key={setName}`: trocar de coleção remonta o bloco e recomeça limpo
// (combinar o filtro de uma coleção com outra costuma devolver "nenhuma carta").
const SetCards = ({ setName }: SetCardsProps) => {
	const [filters, setFilters] = useState<SelectableFilters>({})

	return (
		<>
			<FilterBar filters={filters} onChange={setFilters} />
			<div className='flex flex-1 min-h-0 overflow-hidden'>
				<CardGrid filters={{ ...filters, cardset: setName }} />
			</div>
		</>
	)
}

export default SetCards
