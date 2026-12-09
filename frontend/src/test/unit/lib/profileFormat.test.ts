import { formatMemberSince, getInitials } from '@/lib/profileFormat'

describe('getInitials', () => {
	it.each([
		['João Paulo', 'JP'],
		['Ana Maria da Silva', 'AS'],
		['  ana   souza  ', 'AS'],
		['ana', 'AN'],
		['ana@exemplo.com', 'AN'],
		['x', 'X'],
		['élan vital', 'ÉV'],
	])('should turn %j into %s', (label, expected) => {
		expect(getInitials(label)).toBe(expected)
	})

	it.each([[''], ['   '], [null], [undefined]])(
		'should fall back to a question mark for %j',
		(label) => {
			expect(getInitials(label)).toBe('?')
		},
	)

	it('should not split an emoji in half', () => {
		expect(getInitials('😀 Ana')).toBe('😀A')
	})
})

describe('formatMemberSince', () => {
	it('should show the month and the year in pt-BR', () => {
		// Meio do mês e meio do dia: o fuso do computador não muda o mês.
		expect(formatMemberSince('2026-03-15T12:00:00Z')).toMatch(
			/^mar\.? de 2026$/i,
		)
	})

	it.each([[undefined], [null], [''], ['not a date']])(
		'should return null for %j',
		(value) => {
			expect(formatMemberSince(value)).toBeNull()
		},
	)
})
