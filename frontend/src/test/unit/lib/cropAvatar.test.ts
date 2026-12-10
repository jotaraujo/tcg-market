import { AVATAR_OUTPUT_SIZE, cropAvatar } from '@/lib/cropAvatar'

// O jsdom não desenha: no lugar do canvas e da imagem usamos falsos que registram o que o
// código pediu. O que se testa é o QUE é desenhado e a ordem, não os pixels.
const calls: string[] = []
const context = {
	fillStyle: '',
	imageSmoothingQuality: '',
	fillRect: vi.fn(() => calls.push('fillRect')),
	drawImage: vi.fn(() => calls.push('drawImage')),
}
const toBlob = vi.fn()
const getContext = vi.fn()

let imageLoads = true

class FakeImage {
	onload: (() => void) | null = null
	onerror: (() => void) | null = null
	set src(_value: string) {
		queueMicrotask(() => (imageLoads ? this.onload?.() : this.onerror?.()))
	}
}

const area = { x: 10, y: 20, width: 300, height: 300 }
const photo = new Blob(['x'], { type: 'image/png' })

beforeEach(() => {
	calls.length = 0
	imageLoads = true
	context.fillStyle = ''
	context.imageSmoothingQuality = ''
	context.fillRect.mockClear()
	context.drawImage.mockClear()
	getContext.mockReset().mockReturnValue(context)
	toBlob
		.mockReset()
		.mockImplementation((callback: BlobCallback) =>
			callback(new Blob(['jpeg'], { type: 'image/jpeg' })),
		)

	vi.stubGlobal('Image', FakeImage)
	URL.createObjectURL = vi.fn(() => 'blob:foto')
	URL.revokeObjectURL = vi.fn()
	vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
		getContext,
	)
	HTMLCanvasElement.prototype.toBlob = toBlob
})

afterEach(() => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describe('cropAvatar', () => {
	it('should draw the chosen area scaled to a 512x512 square', async () => {
		await cropAvatar(photo, area)

		expect(context.drawImage).toHaveBeenCalledWith(
			expect.any(FakeImage),
			10,
			20,
			300,
			300,
			0,
			0,
			AVATAR_OUTPUT_SIZE,
			AVATAR_OUTPUT_SIZE,
		)
		expect(AVATAR_OUTPUT_SIZE).toBe(512)
		expect(getContext).toHaveBeenCalledWith('2d')
	})

	it('should size the canvas to 512x512', async () => {
		let sized: [number, number] | undefined
		getContext.mockImplementation(function (this: HTMLCanvasElement) {
			sized = [this.width, this.height]
			return context
		})

		await cropAvatar(photo, area)

		expect(sized).toEqual([512, 512])
	})

	it('should paint a white background BEFORE the photo, so transparency does not turn black', async () => {
		await cropAvatar(photo, area)

		expect(context.fillStyle).toBe('#fff')
		expect(context.fillRect).toHaveBeenCalledWith(0, 0, 512, 512)
		expect(calls).toEqual(['fillRect', 'drawImage'])
	})

	it('should return a JPEG file at quality 0.9', async () => {
		const file = await cropAvatar(photo, area)

		expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.9)
		expect(file).toBeInstanceOf(File)
		expect(file.type).toBe('image/jpeg')
		expect(file.name).toBe('avatar.jpg')
	})

	it('should release the temporary image URL after success', async () => {
		await cropAvatar(photo, area)

		expect(URL.createObjectURL).toHaveBeenCalledWith(photo)
		expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto')
	})

	describe('failures (all become CROP_FAILED and still release the URL)', () => {
		const expectCropFailed = async (promise: Promise<File>) => {
			await expect(promise).rejects.toEqual(
				expect.objectContaining({
					name: 'AvatarUploadError',
					code: 'CROP_FAILED',
				}),
			)
			expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto')
		}

		it('should fail when the image cannot be decoded', async () => {
			imageLoads = false

			await expectCropFailed(cropAvatar(photo, area))
		})

		it('should fail when the canvas has no 2d context', async () => {
			getContext.mockReturnValue(null)

			await expectCropFailed(cropAvatar(photo, area))
		})

		it('should fail when the canvas cannot produce a file', async () => {
			toBlob.mockImplementation((callback: BlobCallback) => callback(null))

			await expectCropFailed(cropAvatar(photo, area))
		})
	})

	it.each([
		['width zero', { ...area, width: 0 }],
		['negative height', { ...area, height: -5 }],
		['NaN coordinate', { ...area, x: Number.NaN }],
		['infinite size', { ...area, width: Number.POSITIVE_INFINITY }],
	])('should refuse an invalid area (%s) without touching the image', async (_name, bad) => {
		await expect(cropAvatar(photo, bad)).rejects.toEqual(
			expect.objectContaining({ code: 'CROP_FAILED' }),
		)
		expect(URL.createObjectURL).not.toHaveBeenCalled()
	})
})
