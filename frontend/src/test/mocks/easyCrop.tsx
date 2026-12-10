import type { Area } from 'react-easy-crop'

// O jsdom nunca carrega a imagem, então o react-easy-crop real jamais calcula a área recortada.
// Este falso mostra o zoom recebido e tem um botão que "enquadra" devolvendo uma área fixa.
export const CROP_AREA: Area = { x: 10, y: 20, width: 300, height: 300 }

export const easyCropModule = {
	default: ({
		zoom,
		onCropComplete,
	}: {
		zoom: number
		onCropComplete: (percent: Area, pixels: Area) => void
	}) => (
		<div data-testid='cropper' data-zoom={zoom}>
			<button
				type='button'
				onClick={() => onCropComplete(CROP_AREA, CROP_AREA)}
			>
				enquadrar
			</button>
		</div>
	),
}
