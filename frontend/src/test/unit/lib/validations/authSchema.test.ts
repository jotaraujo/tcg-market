import { loginSchema, signUpSchema } from '@/lib/validations/authSchema'

describe('loginSchema', () => {
	it('should trim and lowercase the email', () => {
		const result = loginSchema.parse({
			email: ' Ana@Mail.COM  ',
			password: 'x',
		})
		expect(result.email).toBe('ana@mail.com')
	})

	it('should accept a short password, with no minimum length', () => {
		const result = loginSchema.safeParse({ email: 'a@b.co', password: 'X' })
		expect(result.success).toBe(true)
	})

	it('should reject an empty password', () => {
		const result = loginSchema.safeParse({ email: 'a@b.co', password: '' })
		expect(result.success).toBe(false)
	})

	it('should reject an invalid email', () => {
		const result = loginSchema.safeParse({ email: 'a@', password: 'x' })
		expect(result.success).toBe(false)
	})
})

describe('signUpSchema', () => {
	it('should trim and lowercase the email', () => {
		const result = signUpSchema.parse({
			nickname: 'Ana',
			email: '  Ana@Mail.COM ',
			password: '12345678',
			confirmPassword: '12345678',
		})
		expect(result.email).toBe('ana@mail.com')
	})

	it('should reject an invalid email, a short password and empty fields', () => {
		expect(
			signUpSchema.safeParse({
				nickname: 'Ana',
				email: 'a@',
				password: '1234567',
				confirmPassword: '1234567',
			}).success,
		).toBe(false)
		expect(
			signUpSchema.safeParse({
				nickname: 'Ana',
				email: '',
				password: '',
				confirmPassword: '',
			}).success,
		).toBe(false)
	})

	it('should reject a 7-character password with a message about the minimum', () => {
		const result = signUpSchema.safeParse({
			nickname: 'Ana',
			email: 'a@b.co',
			password: '1234567',
			confirmPassword: '1234567',
		})
		expect(result.success).toBe(false)

		const passwordIssue = result.error?.issues.find(
			(issue) => issue.path[0] === 'password',
		)
		expect(passwordIssue).toBeDefined()
		expect(passwordIssue?.message).toContain('8')
	})

	it('should point the mismatch error at confirmPassword', () => {
		const result = signUpSchema.safeParse({
			nickname: 'Ana',
			email: 'a@b.co',
			password: '12345678',
			confirmPassword: '87654321',
		})
		const fields = result.success
			? []
			: result.error.issues.map((issue) => issue.path[0])
		expect(fields).toContain('confirmPassword')
	})

	it('should accept a valid sign-up', () => {
		const result = signUpSchema.safeParse({
			nickname: 'Ana',
			email: 'a@b.co',
			password: '12345678',
			confirmPassword: '12345678',
		})
		expect(result.success).toBe(true)
	})

	it('should trim the nickname', () => {
		const result = signUpSchema.parse({
			nickname: '  Ana Duelista  ',
			email: 'a@b.co',
			password: '12345678',
			confirmPassword: '12345678',
		})
		expect(result.nickname).toBe('Ana Duelista')
	})

	it.each([
		['missing', undefined],
		['empty', ''],
		['one letter', 'a'],
		['too long', 'a'.repeat(31)],
		['with a zero-width character', 'An​a'],
	])('should reject a %s nickname and point the error at nickname', (_name, nickname) => {
		const result = signUpSchema.safeParse({
			nickname,
			email: 'a@b.co',
			password: '12345678',
			confirmPassword: '12345678',
		})

		expect(result.success).toBe(false)
		const fields = result.success
			? []
			: result.error.issues.map((issue) => issue.path[0])
		expect(fields).toContain('nickname')
	})
})
