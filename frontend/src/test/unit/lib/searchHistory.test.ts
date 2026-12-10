import {
	addTerm,
	MAX_HISTORY_ITEMS,
	MAX_HISTORY_TERM_LENGTH,
	normalizeTerm,
	removeTerm,
	sanitizeHistory,
} from '@/lib/searchHistory'

describe('normalizeTerm', () => {
	it.each([
		['trims the ends', '  Dark Magician  ', 'Dark Magician'],
		['collapses inner whitespace', 'Dark   \t Magician', 'Dark Magician'],
		['keeps the casing the user typed', 'bLuE-eYeS', 'bLuE-eYeS'],
		['accepts exactly 2 characters', 'ab', 'ab'],
		[
			'accepts exactly the maximum length',
			'a'.repeat(MAX_HISTORY_TERM_LENGTH),
			'a'.repeat(MAX_HISTORY_TERM_LENGTH),
		],
	])('should %s', (_name, input, expected) => {
		expect(normalizeTerm(input)).toBe(expected)
	})

	it.each([
		['empty', ''],
		['only spaces', '     '],
		['one character', 'a'],
		['one character padded with spaces', '  a  '],
		['over the maximum length', 'a'.repeat(MAX_HISTORY_TERM_LENGTH + 1)],
		['a number', 42],
		['null', null],
		['an object', { term: 'Dark Magician' }],
	])('should refuse %s', (_name, input) => {
		expect(normalizeTerm(input)).toBeNull()
	})
})

describe('addTerm', () => {
	it('should put the new term at the top', () => {
		expect(addTerm(['Blue-Eyes', 'Exodia'], 'Dark Magician')).toEqual([
			'Dark Magician',
			'Blue-Eyes',
			'Exodia',
		])
	})

	it('should move a repeated term to the top instead of duplicating it, ignoring the case', () => {
		const result = addTerm(
			['Blue-Eyes', 'Dark Magician', 'Exodia'],
			'dark  MAGICIAN',
		)

		// o que vale é a grafia da busca mais recente
		expect(result).toEqual(['dark MAGICIAN', 'Blue-Eyes', 'Exodia'])
	})

	it('should keep only the most recent MAX_HISTORY_ITEMS, dropping the oldest', () => {
		const full = Array.from(
			{ length: MAX_HISTORY_ITEMS },
			(_, i) => `term ${i}`,
		)

		const result = addTerm(full, 'brand new')

		expect(result).toHaveLength(MAX_HISTORY_ITEMS)
		expect(result[0]).toBe('brand new')
		expect(result).not.toContain(`term ${MAX_HISTORY_ITEMS - 1}`)
	})

	it('should return the very same list for an invalid term, so nothing is rewritten', () => {
		const history = ['Exodia']

		expect(addTerm(history, ' a ')).toBe(history)
		expect(addTerm(history, '')).toBe(history)
	})

	it('should not mutate the list it received', () => {
		const history = Object.freeze(['Exodia']) as string[]

		expect(() => addTerm(history, 'Dark Magician')).not.toThrow()
		expect(history).toEqual(['Exodia'])
	})
})

describe('removeTerm', () => {
	it('should remove the term ignoring the case', () => {
		expect(removeTerm(['Blue-Eyes', 'Exodia'], 'BLUE-EYES')).toEqual(['Exodia'])
	})

	it('should leave the list as it was when the term is not there', () => {
		expect(removeTerm(['Exodia'], 'Dark Magician')).toEqual(['Exodia'])
	})
})

describe('sanitizeHistory', () => {
	it.each([
		['a string', 'Dark Magician'],
		['an object', { 0: 'Dark Magician' }],
		['null', null],
		['undefined', undefined],
		['a number', 7],
	])('should turn %s into an empty list', (_name, raw) => {
		expect(sanitizeHistory(raw)).toEqual([])
	})

	it('should drop what is not a valid term and keep the order of the rest', () => {
		const raw = [
			'Exodia',
			42,
			null,
			'',
			' x ',
			{ a: 1 },
			'Blue-Eyes',
			'a'.repeat(200),
		]

		expect(sanitizeHistory(raw)).toEqual(['Exodia', 'Blue-Eyes'])
	})

	it('should clean each term and drop repeats, keeping the first (most recent) one', () => {
		const raw = [
			'  Dark   Magician ',
			'dark magician',
			'Exodia',
			'DARK MAGICIAN',
		]

		expect(sanitizeHistory(raw)).toEqual(['Dark Magician', 'Exodia'])
	})

	it('should keep at most MAX_HISTORY_ITEMS', () => {
		const raw = Array.from({ length: 30 }, (_, i) => `term ${i}`)

		const result = sanitizeHistory(raw)

		expect(result).toHaveLength(MAX_HISTORY_ITEMS)
		expect(result[0]).toBe('term 0')
	})
})
