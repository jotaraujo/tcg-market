import { ApiError } from '@/lib/api/backend'
import {
	AVATAR_MAX_BYTES,
	AvatarUploadError,
	classifySaveError,
	classifyStorageError,
	removeAvatarFile,
	removeOtherAvatars,
	uploadAvatarFile,
	validateAvatarFile,
} from '@/lib/avatarUpload'
import {
	resetSupabaseMock,
	storageBucketMock,
	supabaseMock,
} from '@/test/mocks/supabase'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

// O tamanho é lido de `file.size`: forçamos o valor em vez de alocar 8 MiB reais.
const fileOf = (type: string, size = 1024, name = 'foto') => {
	const file = new File(['x'], name, { type })
	Object.defineProperty(file, 'size', { value: size })
	return file
}

beforeEach(() => {
	resetSupabaseMock()
})

describe('validateAvatarFile', () => {
	it.each(['image/jpeg', 'image/png'])('should accept %s', (type) => {
		expect(validateAvatarFile(fileOf(type))).toBeNull()
	})

	it.each([
		'image/gif',
		'image/webp',
		'image/heic',
		'application/pdf',
		'',
	])('should reject type "%s"', (type) => {
		expect(validateAvatarFile(fileOf(type))).toBe('INVALID_TYPE')
	})

	it('should accept a file of exactly 8 MiB and reject one byte more', () => {
		expect(validateAvatarFile(fileOf('image/png', AVATAR_MAX_BYTES))).toBeNull()
		expect(validateAvatarFile(fileOf('image/png', AVATAR_MAX_BYTES + 1))).toBe(
			'TOO_LARGE',
		)
	})

	it('should report the type before the size', () => {
		expect(validateAvatarFile(fileOf('image/gif', AVATAR_MAX_BYTES + 1))).toBe(
			'INVALID_TYPE',
		)
	})
})

describe('uploadAvatarFile', () => {
	beforeEach(() => {
		vi.spyOn(Date, 'now').mockReturnValue(1733850000000)
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('should upload to the user folder with a new name, never overwriting', async () => {
		const file = fileOf('image/png', 100, 'minha foto.PNG')

		const result = await uploadAvatarFile('u1', file)

		expect(supabaseMock.storage.from).toHaveBeenCalledWith('avatars')
		expect(storageBucketMock.upload).toHaveBeenCalledWith(
			'u1/1733850000000.png',
			file,
			{ contentType: 'image/png', upsert: false },
		)
		expect(result).toEqual({
			name: '1733850000000.png',
			url: 'https://projeto.supabase.test/storage/v1/object/public/avatars/u1/1733850000000.png',
		})
	})

	it('should derive the extension from the MIME type, not from the file name', async () => {
		const result = await uploadAvatarFile(
			'u1',
			fileOf('image/jpeg', 100, 'foto.png'),
		)

		expect(result.name).toBe('1733850000000.jpg')
	})

	it('should throw UPLOAD_FAILED when the storage refuses the file', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {})
		const storageError = Object.assign(new Error('Bucket not found'), {
			status: 404,
		})
		storageBucketMock.upload.mockResolvedValue({
			data: null,
			error: storageError,
		})

		await expect(uploadAvatarFile('u1', fileOf('image/png'))).rejects.toEqual(
			expect.objectContaining({
				name: 'AvatarUploadError',
				code: 'STORAGE_UNAVAILABLE',
			}),
		)
		expect(storageBucketMock.getPublicUrl).not.toHaveBeenCalled()
		// o erro cru vai para o console, para quem precisa depurar
		expect(log).toHaveBeenCalledWith(expect.any(String), storageError)
	})
})

describe('classifyStorageError', () => {
	const apiError = (status: number, message: string) =>
		Object.assign(new Error(message), { status })

	it.each([
		[401, 'jwt expired', 'SESSION_EXPIRED'],
		[403, 'new row violates row-level security policy', 'FORBIDDEN'],
		[400, 'new row violates row-level security policy', 'FORBIDDEN'],
		[404, 'Bucket not found', 'STORAGE_UNAVAILABLE'],
		[400, 'Bucket not found', 'STORAGE_UNAVAILABLE'],
		[413, 'The object exceeded the maximum allowed size', 'TOO_LARGE'],
		[415, 'mime type image/gif is not supported', 'INVALID_TYPE'],
		[400, 'mime type image/gif is not supported', 'INVALID_TYPE'],
		[429, 'Too many requests', 'RATE_LIMITED'],
		[500, 'Internal error', 'SERVER_ERROR'],
		[503, 'Unavailable', 'SERVER_ERROR'],
		[409, 'The resource already exists', 'UPLOAD_FAILED'],
		[400, 'qualquer outra coisa', 'UPLOAD_FAILED'],
	])('should map status %i "%s" to %s', (status, message, code) => {
		expect(classifyStorageError(apiError(status, message))).toBe(code)
	})

	it.each([
		['a network failure (no HTTP status)', new TypeError('Failed to fetch')],
		['an unknown error shape', { message: 'x' }],
		['null', null],
	])('should treat %s as NETWORK', (_name, error) => {
		expect(classifyStorageError(error)).toBe('NETWORK')
	})
})

describe('classifySaveError', () => {
	it.each([
		[401, 'SESSION_EXPIRED'],
		[429, 'RATE_LIMITED'],
		[500, 'SERVER_ERROR'],
		[503, 'SERVER_ERROR'],
		[400, 'SAVE_FAILED'],
		[404, 'SAVE_FAILED'],
	])('should map an API %i to %s', (status, code) => {
		expect(classifySaveError(new ApiError(status, 'X', 'x'))).toBe(code)
	})

	it('should treat a non-API error (fetch failed) as NETWORK', () => {
		expect(classifySaveError(new TypeError('Failed to fetch'))).toBe('NETWORK')
	})
})

describe('removeOtherAvatars', () => {
	it('should remove every file in the user folder except the new one', async () => {
		storageBucketMock.list.mockResolvedValue({
			data: [{ name: '1.png' }, { name: '2.jpg' }, { name: '3.png' }],
			error: null,
		})

		await removeOtherAvatars('u1', '3.png')

		expect(storageBucketMock.list).toHaveBeenCalledWith('u1')
		expect(storageBucketMock.remove).toHaveBeenCalledWith([
			'u1/1.png',
			'u1/2.jpg',
		])
	})

	it('should not call remove when the new photo is the only one', async () => {
		storageBucketMock.list.mockResolvedValue({
			data: [{ name: '3.png' }],
			error: null,
		})

		await removeOtherAvatars('u1', '3.png')

		expect(storageBucketMock.remove).not.toHaveBeenCalled()
	})

	it('should never throw, even when listing or removing fails', async () => {
		storageBucketMock.list.mockRejectedValue(new Error('rede'))
		await expect(removeOtherAvatars('u1', '3.png')).resolves.toBeUndefined()

		storageBucketMock.list.mockResolvedValue({
			data: [{ name: '1.png' }],
			error: null,
		})
		storageBucketMock.remove.mockRejectedValue(new Error('rede'))
		await expect(removeOtherAvatars('u1', '3.png')).resolves.toBeUndefined()
	})
})

describe('removeAvatarFile', () => {
	it('should remove the given file from the user folder and never throw', async () => {
		await removeAvatarFile('u1', '3.png')
		expect(storageBucketMock.remove).toHaveBeenCalledWith(['u1/3.png'])

		storageBucketMock.remove.mockRejectedValue(new Error('rede'))
		await expect(removeAvatarFile('u1', '3.png')).resolves.toBeUndefined()
	})
})

it('AvatarUploadError should carry its code', () => {
	expect(new AvatarUploadError('TOO_LARGE').code).toBe('TOO_LARGE')
})
