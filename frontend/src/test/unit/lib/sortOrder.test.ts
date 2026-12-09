import { describe, expect, it } from 'vitest'
import {
	DEFAULT_SORT_ORDER,
	flipSortOrder,
	SORT_ORDER_LABELS,
} from '@/lib/sortOrder'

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

describe('SORT_ORDER_LABELS', () => {
	it('should read the name as A → Z and Z → A', () => {
		expect(SORT_ORDER_LABELS.name).toEqual({ asc: 'A → Z', desc: 'Z → A' })
	})

	it.each([
		'atk',
		'def',
		'level',
	] as const)('should read %s from the highest or the lowest value', (field) => {
		expect(SORT_ORDER_LABELS[field]).toEqual({
			asc: 'Menor → maior',
			desc: 'Maior → menor',
		})
	})
})
