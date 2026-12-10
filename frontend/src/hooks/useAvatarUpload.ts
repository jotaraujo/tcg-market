import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api/backend'
import {
	AvatarUploadError,
	classifySaveError,
	removeAvatarFile,
	removeOtherAvatars,
	uploadAvatarFile,
	validateAvatarFile,
} from '@/lib/avatarUpload'
import { useAuthStore } from '@/stores/useAuthStore'
import type { Me } from '@/types/account'

/**
 * Troca a foto de perfil. Ordem importa:
 * 1. valida o arquivo (sem rede);
 * 2. envia ao Storage;
 * 3. grava a URL no backend (`PATCH /api/me`); se falhar, desfaz o envio para não deixar órfão;
 * 4. só então apaga as fotos antigas (se a faxina falhar, a foto nova já vale).
 */
export function useAvatarUpload() {
	const userId = useAuthStore((state) => state.user?.id)
	const queryClient = useQueryClient()
	const meKey = ['me', userId]

	return useMutation<string, AvatarUploadError, File>({
		mutationFn: async (file) => {
			if (!userId) throw new AvatarUploadError('UPLOAD_FAILED')

			const invalid = validateAvatarFile(file)
			if (invalid) throw new AvatarUploadError(invalid)

			const { name, url } = await uploadAvatarFile(userId, file)

			try {
				await apiFetch('/api/me', {
					method: 'PATCH',
					body: JSON.stringify({ avatarUrl: url }),
				})
			} catch (error) {
				console.error('[avatar] falha ao gravar a URL no backend:', error)
				await removeAvatarFile(userId, name)
				throw new AvatarUploadError(classifySaveError(error))
			}

			await removeOtherAvatars(userId, name)
			return url
		},
		onSuccess: (url) => {
			// Mostra a foto nova já, sem esperar outra ida ao servidor.
			if (queryClient.getQueryData<Me>(meKey)) {
				queryClient.setQueryData<Me>(meKey, (old) =>
					old ? { ...old, avatarUrl: url } : old,
				)
			} else {
				queryClient.invalidateQueries({ queryKey: meKey })
			}
		},
	})
}
