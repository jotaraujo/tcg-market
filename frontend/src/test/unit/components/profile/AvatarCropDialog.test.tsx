import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AvatarCropDialog from '@/components/profile/AvatarCropDialog'
import { CROP_AREA } from '@/test/mocks/easyCrop'

vi.mock('react-easy-crop', async () => {
	const { easyCropModule } = await import('@/test/mocks/easyCrop')
	return easyCropModule
})

const photo = new File(['x'], 'foto.png', { type: 'image/png' })

beforeEach(() => {
	URL.createObjectURL = vi.fn(() => 'blob:foto')
	URL.revokeObjectURL = vi.fn()
})

const setup = (
	props: Partial<React.ComponentProps<typeof AvatarCropDialog>> = {},
) => {
	const onCancel = props.onCancel ?? vi.fn()
	const onConfirm = props.onConfirm ?? vi.fn()
	render(
		<AvatarCropDialog
			file={photo}
			onCancel={onCancel}
			onConfirm={onConfirm}
			{...props}
		/>,
	)
	return { onCancel, onConfirm }
}

const save = () => screen.getByRole('button', { name: /salvar foto/i })

describe('AvatarCropDialog', () => {
	it('should stay closed without a file', () => {
		setup({ file: null })

		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
	})

	it('should open as a named dialog with the cropper when there is a file', () => {
		setup()

		expect(
			screen.getByRole('dialog', { name: /ajustar foto/i }),
		).toBeInTheDocument()
		expect(screen.getByTestId('cropper')).toBeInTheDocument()
	})

	it('should release the temporary image URL when it closes', () => {
		const { unmount } = render(
			<AvatarCropDialog file={photo} onCancel={vi.fn()} onConfirm={vi.fn()} />,
		)
		expect(URL.createObjectURL).toHaveBeenCalledWith(photo)

		unmount()

		expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto')
	})

	it('should call onCancel from the Cancelar button and from Escape', async () => {
		const user = userEvent.setup()
		const { onCancel } = setup()

		await user.click(screen.getByRole('button', { name: /cancelar/i }))
		await user.keyboard('{Escape}')

		expect(onCancel).toHaveBeenCalledTimes(2)
	})

	it('should not allow saving until the cropper reports an area', async () => {
		const user = userEvent.setup()
		setup()

		expect(save()).toBeDisabled()

		await user.click(screen.getByRole('button', { name: /enquadrar/i }))

		expect(save()).toBeEnabled()
	})

	it('should confirm with the area the cropper reported', async () => {
		const user = userEvent.setup()
		const { onConfirm } = setup()

		await user.click(screen.getByRole('button', { name: /enquadrar/i }))
		await user.click(save())

		expect(onConfirm).toHaveBeenCalledTimes(1)
		expect(onConfirm).toHaveBeenCalledWith(CROP_AREA)
	})

	it('should block a second save and the cancel while saving', async () => {
		const user = userEvent.setup()
		let finish: () => void = () => {}
		const onConfirm = vi.fn(
			() => new Promise<void>((resolve) => (finish = resolve)),
		)
		setup({ onConfirm })
		await user.click(screen.getByRole('button', { name: /enquadrar/i }))

		await user.click(save())

		const saving = screen.getByRole('button', { name: /salvando/i })
		expect(saving).toBeDisabled()
		expect(screen.getByRole('button', { name: /cancelar/i })).toBeDisabled()
		await user.click(saving)
		expect(onConfirm).toHaveBeenCalledTimes(1)

		await act(async () => finish())
		expect(save()).toBeEnabled()
	})

	it('should pass the zoom slider value to the cropper', () => {
		setup()

		fireEvent.change(screen.getByRole('slider', { name: /zoom/i }), {
			target: { value: '2.5' },
		})

		expect(screen.getByTestId('cropper')).toHaveAttribute('data-zoom', '2.5')
	})

	it('should start every photo with the zoom reset', () => {
		const { rerender } = render(
			<AvatarCropDialog file={photo} onCancel={vi.fn()} onConfirm={vi.fn()} />,
		)
		fireEvent.change(screen.getByRole('slider', { name: /zoom/i }), {
			target: { value: '2' },
		})

		rerender(
			<AvatarCropDialog file={null} onCancel={vi.fn()} onConfirm={vi.fn()} />,
		)
		rerender(
			<AvatarCropDialog file={photo} onCancel={vi.fn()} onConfirm={vi.fn()} />,
		)

		expect(screen.getByTestId('cropper')).toHaveAttribute('data-zoom', '1')
	})
})
