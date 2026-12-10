import { useAuthStore } from '@/stores/useAuthStore'
import { useMe } from './useMe'

/**
 * A foto que o app mostra para quem está logado, em ordem de prioridade:
 * 1. a que a pessoa enviou (`Profile.avatarUrl`, via backend);
 * 2. a da conta Google, vinda da sessão;
 * 3. nenhuma (`null`): a tela mostra as iniciais.
 * Header e perfil usam este hook, então nunca divergem.
 */
export function useAvatarUrl(): string | null {
	const sessionAvatar = useAuthStore((state) => state.user?.avatarUrl)
	const { data } = useMe()

	return data?.avatarUrl ?? sessionAvatar ?? null
}
