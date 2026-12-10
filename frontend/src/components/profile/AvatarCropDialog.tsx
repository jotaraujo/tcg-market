import { useEffect, useState } from 'react'
import Cropper from 'react-easy-crop'
import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import type { CropArea } from '@/lib/cropAvatar'

interface AvatarCropDialogProps {
	/** Foto escolhida no computador; `null` mantém o diálogo fechado. */
	file: File | null
	onCancel: () => void
	/** Recebe a região escolhida (em pixels da imagem original). */
	onConfirm: (area: CropArea) => Promise<void> | void
}

const MIN_ZOOM = 1
const MAX_ZOOM = 3

/**
 * Corpo do diálogo. Fica DENTRO do conteúdo do Radix, que só monta quando aberto:
 * cada foto nova começa com enquadramento e zoom zerados, sem precisar resetar nada.
 */
const CropBody = ({
	file,
	onCancel,
	onConfirm,
}: Required<Pick<AvatarCropDialogProps, 'onCancel' | 'onConfirm'>> & {
	file: File
}) => {
	const [imageUrl, setImageUrl] = useState<string>()
	const [crop, setCrop] = useState({ x: 0, y: 0 })
	const [zoom, setZoom] = useState(MIN_ZOOM)
	const [area, setArea] = useState<CropArea | null>(null)
	const [saving, setSaving] = useState(false)

	useEffect(() => {
		const url = URL.createObjectURL(file)
		setImageUrl(url)
		return () => URL.revokeObjectURL(url)
	}, [file])

	const handleSave = async () => {
		if (!area || saving) return
		setSaving(true)
		try {
			await onConfirm(area)
		} finally {
			setSaving(false)
		}
	}

	return (
		<>
			<DialogHeader>
				<DialogTitle>Ajustar foto</DialogTitle>
				<DialogDescription>
					Arraste para enquadrar e use o zoom. Só a parte dentro do círculo será
					salva.
				</DialogDescription>
			</DialogHeader>

			{/* O Cropper preenche o container: ele precisa de altura própria e `relative`. */}
			<div className='relative aspect-square w-full overflow-hidden rounded-input bg-paper-3'>
				{imageUrl && (
					<Cropper
						image={imageUrl}
						crop={crop}
						zoom={zoom}
						minZoom={MIN_ZOOM}
						maxZoom={MAX_ZOOM}
						aspect={1}
						cropShape='round'
						showGrid={false}
						onCropChange={setCrop}
						onZoomChange={setZoom}
						onCropComplete={(_percent, pixels) => setArea(pixels)}
					/>
				)}
			</div>

			<label className='flex items-center gap-sm text-sm text-ink-2'>
				Zoom
				<input
					type='range'
					min={MIN_ZOOM}
					max={MAX_ZOOM}
					step={0.01}
					value={zoom}
					onChange={(event) => setZoom(Number(event.target.value))}
					className='h-11 flex-1 cursor-pointer accent-brand'
				/>
			</label>

			<DialogFooter>
				<Button variant='outline' onClick={onCancel} disabled={saving}>
					Cancelar
				</Button>
				<Button onClick={handleSave} disabled={!area || saving}>
					{saving ? 'Salvando…' : 'Salvar foto'}
				</Button>
			</DialogFooter>
		</>
	)
}

const AvatarCropDialog = ({
	file,
	onCancel,
	onConfirm,
}: AvatarCropDialogProps) => (
	<Dialog open={file !== null} onOpenChange={(open) => !open && onCancel()}>
		<DialogContent>
			{file && (
				<CropBody file={file} onCancel={onCancel} onConfirm={onConfirm} />
			)}
		</DialogContent>
	</Dialog>
)

export default AvatarCropDialog
