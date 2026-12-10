import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api/backend'
import { classifyNicknameError, NicknameError } from '@/lib/nickname'
import { useAuthStore } from '@/stores/useAuthStore'
import type { Me } from '@/types/account'

/**
 * Troca o apelido (`PATCH /api/me` com `{ name }`). O servidor devolve o nome já aparado; é ele
 * que vai para o cache, então header e perfil mostram o mesmo valor que ficou gravado.
 */
export function useUpdateNickname() {
	const userId = useAuthStore((state) => state.user?.id)
	const queryClient = useQueryClient()
	const meKey = ['me', userId]

	return useMutation<string, NicknameError, string>({
		mutationFn: async (nickname) => {
			try {
				const saved = await apiFetch<{ name: string | null }>('/api/me', {
					method: 'PATCH',
					body: JSON.stringify({ name: nickname }),
				})
				return saved.name ?? nickname
			} catch (error) {
				throw new NicknameError(classifyNicknameError(error))
			}
		},
		onSuccess: (name) => {
			// Mostra o apelido novo já, sem esperar outra ida ao servidor.
			if (queryClient.getQueryData<Me>(meKey)) {
				queryClient.setQueryData<Me>(meKey, (old) =>
					old ? { ...old, name } : old,
				)
			} else {
				queryClient.invalidateQueries({ queryKey: meKey })
			}
		},
	})
}
