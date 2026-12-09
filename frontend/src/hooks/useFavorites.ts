import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FIVE_MINUTES_MS } from '@/constants/time'
import { type ApiError, apiFetch } from '@/lib/api/backend'
import { useAuthStore } from '@/stores/useAuthStore'

// O id na chave: o cache de uma pessoa nunca serve a outra.
export const favoritesKey = (userId: string) => ['favorites', userId] as const

export function useFavorites() {
	const userId = useAuthStore((state) => state.user?.id)

	return useQuery({
		queryKey: favoritesKey(userId ?? ''),
		queryFn: async () =>
			(await apiFetch<{ cardIds: string[] }>('/api/favorites')).cardIds,
		enabled: Boolean(userId),
		// Dezenas de botões montam ao rolar o grid; sem isto cada um novo refaria a busca.
		// O toggle mantém a lista certa (otimista + invalidação), então 5 min é seguro.
		staleTime: FIVE_MINUTES_MS,
	})
}

export function useFavoriteToggle(cardId: string) {
	const userId = useAuthStore((state) => state.user?.id)
	const queryClient = useQueryClient()
	const { data } = useFavorites()
	const key = favoritesKey(userId ?? '')
	const toggleKey = ['favorite-toggle', cardId] as const

	const mutation = useMutation<
		unknown,
		ApiError,
		{ add: boolean },
		{ previous: string[] | undefined }
	>({
		mutationKey: toggleKey,
		// Mutações do mesmo cardId rodam UMA DE CADA VEZ: dois cliques rápidos viram
		// POST e depois DELETE, nunca em paralelo (a ordem de chegada no servidor
		// poderia inverter e a tela divergir do banco).
		scope: { id: `favorite-${cardId}` },
		mutationFn: ({ add }) =>
			add
				? apiFetch('/api/favorites', {
						method: 'POST',
						body: JSON.stringify({ cardId }),
					})
				: apiFetch(`/api/favorites/${cardId}`, { method: 'DELETE' }),
		onMutate: async ({ add }) => {
			// Cancela buscas em andamento: uma resposta velha não pode sobrescrever o otimista.
			await queryClient.cancelQueries({ queryKey: key })
			const previous = queryClient.getQueryData<string[]>(key)
			queryClient.setQueryData<string[]>(key, (old = []) =>
				add
					? [cardId, ...old.filter((id) => id !== cardId)]
					: old.filter((id) => id !== cardId),
			)
			return { previous }
		},
		onError: (_error, _variables, context) => {
			// Falhou: volta o ícone para o estado anterior.
			queryClient.setQueryData(key, context?.previous)
		},
		onSettled: () => {
			// Reconcilia com o servidor. Com dois cliques rápidos, a busca disparada aqui
			// pela 1ª mutação é cancelada pelo `cancelQueries` do `onMutate` da 2ª (que
			// começa em seguida, graças ao `scope`), então o ícone não pisca.
			void queryClient.invalidateQueries({ queryKey: key })
			// O total de favoritos do perfil mudou.
			void queryClient.invalidateQueries({ queryKey: ['me', userId] })
		},
	})

	return {
		isFavorite: data?.includes(cardId) ?? false,
		isPending: mutation.isPending,
		error: mutation.error,
		toggle: () => {
			if (!userId) return
			// Lê do cache NO MOMENTO do clique (já com o otimista do clique anterior).
			const current = queryClient.getQueryData<string[]>(key) ?? []
			mutation.mutate({ add: !current.includes(cardId) })
		},
	}
}
