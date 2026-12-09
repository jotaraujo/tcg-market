import { useQuery } from '@tanstack/react-query'
import { ONE_DAY_MS, ONE_WEEK_MS } from '@/constants/time'
import { fetchAllCards } from '@/lib/api/ygoprodeck'
import {
	type BanFormat,
	type BanSort,
	filterByBanStatus,
	sortByBanStatus,
} from '@/lib/banlist'
import type { BanStatus } from '@/types/card'
import type { CardFilters } from '@/types/filters'

interface BanlistQuery {
	format: BanFormat
	// Filtros que a API entende (tipo, atributo, raça, nível, ordenação dela, nome).
	filters: Omit<CardFilters, 'num' | 'offset' | 'banlist'>
	// Os dois abaixo a API NÃO entende: são aplicados aqui, sobre a lista inteira.
	status?: BanStatus
	sort?: BanSort
}

// A banlist de um formato inteira (~250 cartas, uma chamada, sem quota). Status e
// ordenação por banimento ficam no `select`: mudar um deles NÃO refaz a chamada.
export const useBanlistCards = ({
	format,
	filters,
	status,
	sort,
}: BanlistQuery) => {
	// A banlist sai por nome por padrão. Isso também é o desempate da ordenação por
	// banimento (o sort estável preserva a ordem de entrada dentro de cada status) e mantém
	// a chave da query igual ao alternar a ordenação: trocá-la nunca refaz a chamada.
	const apiFilters = {
		...filters,
		sort: sort ? ('name' as const) : (filters.sort ?? ('name' as const)),
	}

	return useQuery({
		queryKey: ['banlist', format, apiFilters],
		queryFn: () => fetchAllCards({ ...apiFilters, banlist: format }),
		select: (cards) => {
			const filtered = filterByBanStatus(cards, format, status)
			return sort ? sortByBanStatus(filtered, format, sort) : filtered
		},
		staleTime: ONE_DAY_MS,
		gcTime: ONE_WEEK_MS,
	})
}
