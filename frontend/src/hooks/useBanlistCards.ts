import { useQuery } from '@tanstack/react-query'
import { ONE_DAY_MS, ONE_WEEK_MS } from '@/constants/time'
import { fetchAllCards } from '@/lib/api/ygoprodeck'
import {
	type BanFormat,
	filterByBanStatus,
	sortByBanStatus,
} from '@/lib/banlist'
import type { BanStatus } from '@/types/card'
import type { CardFilters, SortOrder } from '@/types/filters'

interface BanlistQuery {
	format: BanFormat
	// Filtros que a API entende (tipo, atributo, raça, nível, ordenação dela, nome).
	filters: Omit<CardFilters, 'num' | 'offset' | 'banlist'>
	// Os dois abaixo a API NÃO entende: são aplicados aqui, sobre a lista inteira.
	status?: BanStatus
	// Direção da ordenação por banimento; sem ela, essa ordenação não está ativa.
	banOrder?: SortOrder
}

// A banlist de um formato inteira (~250 cartas, uma chamada, sem quota). Status e
// ordenação por banimento ficam no `select`: mudar um deles NÃO refaz a chamada.
export const useBanlistCards = ({
	format,
	filters,
	status,
	banOrder,
}: BanlistQuery) => {
	// A banlist sai por nome por padrão. Isso também é o desempate da ordenação por
	// banimento (o sort estável preserva a ordem de entrada dentro de cada status) e mantém
	// a chave da query igual ao alternar a ordenação: trocá-la nunca refaz a chamada.
	const apiFilters = banOrder
		? { ...filters, sort: 'name' as const, sortorder: undefined }
		: { ...filters, sort: filters.sort ?? ('name' as const) }

	return useQuery({
		queryKey: ['banlist', format, apiFilters],
		queryFn: () => fetchAllCards({ ...apiFilters, banlist: format }),
		select: (cards) => {
			const filtered = filterByBanStatus(cards, format, status)
			return banOrder ? sortByBanStatus(filtered, format, banOrder) : filtered
		},
		staleTime: ONE_DAY_MS,
		gcTime: ONE_WEEK_MS,
	})
}
