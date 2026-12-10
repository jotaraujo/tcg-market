import { useAuthStore } from '@/stores/useAuthStore'
import { useMe } from './useMe'

/**
 * O nome que o app mostra para quem está logado, em ordem de prioridade:
 * 1. o do perfil (`Profile.name`: o apelido, se a pessoa trocou);
 * 2. o da sessão (cadastro ou conta Google);
 * 3. nenhum (`null`): a tela mostra o e-mail.
 * Header e perfil usam a mesma ordem, então nunca divergem (mesmo papel do `useAvatarUrl`).
 */
export function useDisplayName(): string | null {
	const sessionName = useAuthStore((state) => state.user?.name)
	const { data } = useMe()

	return data?.name ?? sessionName ?? null
}
