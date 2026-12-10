import { ApiError } from '@/lib/api/backend'
import { classifyNicknameError } from '@/lib/nickname'

describe('classifyNicknameError', () => {
	it.each([
		[400, 'INVALID'],
		[401, 'SESSION_EXPIRED'],
		[429, 'RATE_LIMITED'],
		[500, 'SERVER_ERROR'],
		[503, 'SERVER_ERROR'],
		[404, 'SAVE_FAILED'],
		[403, 'SAVE_FAILED'],
	])('should map HTTP %s to %s', (status, code) => {
		expect(classifyNicknameError(new ApiError(status, 'X', 'x'))).toBe(code)
	})

	it('should treat anything that is not an ApiError (a fetch TypeError) as network', () => {
		expect(classifyNicknameError(new TypeError('Failed to fetch'))).toBe(
			'NETWORK',
		)
	})
})
