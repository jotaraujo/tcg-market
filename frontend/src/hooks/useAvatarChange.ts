import { useState } from 'react'
import { useAvatarUpload } from '@/hooks/useAvatarUpload'
import { type AvatarErrorCode, validateAvatarFile } from '@/lib/avatarUpload'
import { type CropArea, cropAvatar } from '@/lib/cropAvatar'

/**
 * Fluxo completo de trocar a foto: escolher -> enquadrar no diálogo -> recortar -> enviar.
 *
 * - `select`: valida tipo e tamanho do ORIGINAL (8 MB) e só então abre o diálogo.
 * - `confirm`: recorta o JPEG 512x512 e entrega ao `useAvatarUpload`.
 * - `cancel`: fecha sem enviar nada.
 */
export function useAvatarChange() {
	const upload = useAvatarUpload()
	const [pending, setPending] = useState<File | null>(null)
	const [localError, setLocalError] = useState<AvatarErrorCode | null>(null)

	const select = (file: File) => {
		// Nova tentativa: some o "Foto atualizada" ou o erro da anterior.
		upload.reset()

		const invalid = validateAvatarFile(file)
		if (invalid) {
			setLocalError(invalid)
			return
		}
		setLocalError(null)
		setPending(file)
	}

	const cancel = () => setPending(null)

	const confirm = async (area: CropArea) => {
		if (!pending) return

		try {
			const cropped = await cropAvatar(pending, area)
			setLocalError(null)
			setPending(null)
			upload.mutate(cropped)
		} catch {
			// O recorte só falha por imagem ilegível ou canvas indisponível: fecha e explica.
			setPending(null)
			setLocalError('CROP_FAILED')
		}
	}

	return {
		pending,
		select,
		cancel,
		confirm,
		uploading: upload.isPending,
		error: localError ?? upload.error?.code ?? null,
		updated: upload.isSuccess,
	}
}
