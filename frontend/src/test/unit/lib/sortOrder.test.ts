import { describe, expect, it } from 'vitest'
import { DEFAULT_SORT_ORDER, flipSortOrder } from '@/lib/sortOrder'

describe('DEFAULT_SORT_ORDER', () => {
	it('should start the name from A to Z', () => {
		expect(DEFAULT_SORT_ORDER.name).toBe('asc')
	})

	it.each([
		'atk',
		'def',
		'level',
	] as const)('should start %s from the highest value', (field) => {
		expect(DEFAULT_SORT_ORDER[field]).toBe('desc')
	})
})

describe('flipSortOrder', () => {
	it('should turn ascending into descending and back', () => {
		expect(flipSortOrder('asc')).toBe('desc')
		expect(flipSortOrder('desc')).toBe('asc')
	})
})
