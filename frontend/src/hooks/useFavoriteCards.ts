import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ONE_DAY_MS, ONE_WEEK_MS } from '@/constants/time'
import { fetchCardsByIds } from '@/lib/api/ygoprodeck'
import { useAuthStore } from '@/stores/useAuthStore'
import { useFavorites } from './useFavorites'

// As cartas da página de favoritos: primeiro a lista de ids (nosso backend), depois os
// dados das cartas (YGOPRODECK, sem quota). Expõe os dois estados de falha separados.
export function useFavoriteCards() {
	const userId = useAuthStore((state) => state.user?.id)
	const favorites = useFavorites()
	const ids = favorites.data ?? []

	const cards = useQuery({
		queryKey: ['favorite-cards', userId, ids],
		queryFn: ({ signal }) => fetchCardsByIds(ids, signal),
		// Ao (des)favoritar a chave muda: sem isto a página piscaria para o skeleton.
		// Com a lista antiga como placeholder, o `select` abaixo já tira a carta removida.
		placeholderData: keepPreviousData,
		select: (data) => {
			const wanted = new Set(ids)
			return data.filter((card) => wanted.has(String(card.id)))
		},
		staleTime: ONE_DAY_MS,
		gcTime: ONE_WEEK_MS,
	})

	return { favorites, cards, ids }
}
