import { AvatarUploadError } from '@/lib/avatarUpload'

/**
 * Região recortada, em pixels da imagem ORIGINAL (o `croppedAreaPixels` do react-easy-crop).
 */
export interface CropArea {
	x: number
	y: number
	width: number
	height: number
}

/** Lado da foto final. 512 px cobre o maior uso (cartão do perfil, 80 px) com folga para telas 2x/3x. */
export const AVATAR_OUTPUT_SIZE = 512
const OUTPUT_TYPE = 'image/jpeg'
const OUTPUT_QUALITY = 0.9

const cropFailed = () => new AvatarUploadError('CROP_FAILED')

function loadImage(url: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		// Um <img> (não `createImageBitmap`) de propósito: ele aplica a orientação EXIF do mesmo
		// jeito que o <img> que o modal mostra, então as coordenadas do recorte batem com o que
		// o usuário viu (foto de celular tirada em pé não sai deitada).
		const image = new Image()
		image.onload = () => resolve(image)
		image.onerror = () => reject(cropFailed())
		image.src = url
	})
}

const isValidArea = ({ x, y, width, height }: CropArea) =>
	[x, y, width, height].every(Number.isFinite) && width > 0 && height > 0

/**
 * Recorta `area` da imagem e devolve um JPEG quadrado de 512x512, pronto para o
 * `useAvatarUpload`. Como o resultado é sempre pequeno, o limite de 8 MB só vale para o arquivo
 * ORIGINAL escolhido, e a foto salva no bucket pesa uma fração dele.
 */
export async function cropAvatar(source: Blob, area: CropArea): Promise<File> {
	if (!isValidArea(area)) throw cropFailed()

	const url = URL.createObjectURL(source)
	try {
		const image = await loadImage(url)

		const canvas = document.createElement('canvas')
		canvas.width = AVATAR_OUTPUT_SIZE
		canvas.height = AVATAR_OUTPUT_SIZE
		const context = canvas.getContext('2d')
		if (!context) throw cropFailed()

		// JPEG não tem transparência: sem este fundo, os pixels transparentes de um PNG
		// virariam preto.
		context.fillStyle = '#fff'
		context.fillRect(0, 0, AVATAR_OUTPUT_SIZE, AVATAR_OUTPUT_SIZE)
		context.imageSmoothingQuality = 'high'
		context.drawImage(
			image,
			area.x,
			area.y,
			area.width,
			area.height,
			0,
			0,
			AVATAR_OUTPUT_SIZE,
			AVATAR_OUTPUT_SIZE,
		)

		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, OUTPUT_TYPE, OUTPUT_QUALITY),
		)
		if (!blob) throw cropFailed()

		return new File([blob], 'avatar.jpg', { type: OUTPUT_TYPE })
	} finally {
		// Libera a imagem da memória, dê certo ou não.
		URL.revokeObjectURL(url)
	}
}
