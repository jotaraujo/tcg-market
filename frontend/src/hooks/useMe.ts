import { useQuery } from '@tanstack/react-query'
import { ApiError, apiFetch } from '@/lib/api/backend'
import { useAuthStore } from '@/stores/useAuthStore'
import type { Me } from '@/types/account'

// Até 2 novas tentativas, mas só para falha do servidor (cold start do host, Auth fora
// por instantes). Um 4xx não melhora tentando de novo: o token foi recusado.
const retryServerFailure = (failureCount: number, error: Error) =>
	failureCount < 2 && !(error instanceof ApiError && error.status < 500)

export function useMe() {
	const userId = useAuthStore((state) => state.user?.id)

	return useQuery({
		// O id na chave: o cache de uma pessoa nunca serve a outra.
		queryKey: ['me', userId],
		queryFn: () => apiFetch<Me>('/api/me'),
		enabled: Boolean(userId),
		retry: retryServerFailure,
	})
}
