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
	// Ordenar por banimento precisa de um desempate estável dentro de cada status:
	// pede-se à API a ordem por nome, que o sort estável preserva.
	const apiFilters = sort ? { ...filters, sort: 'name' as const } : filters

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
