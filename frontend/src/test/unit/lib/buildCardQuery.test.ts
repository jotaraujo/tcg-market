import { describe, expect, it } from 'vitest'
import { buildCardQuery } from '@/lib/buildCardQuery'

const params = (query: string) => new URLSearchParams(query)

describe('buildCardQuery', () => {
	it('should serialize only the filters that have a value', () => {
		const query = params(
			buildCardQuery({
				attribute: 'WATER',
				level: 4,
				fname: '',
				name: undefined,
			}),
		)

		expect(query.get('attribute')).toBe('WATER')
		expect(query.get('level')).toBe('4')
		expect(query.has('fname')).toBe(false)
		expect(query.has('name')).toBe(false)
	})

	it('should return an empty query without filters', () => {
		expect(buildCardQuery({})).toBe('')
	})

	describe('ordenação por ATK, DEF ou nível', () => {
		it('should drop the cards without ATK when sorting by ATK', () => {
			const query = params(buildCardQuery({ sort: 'atk', sortorder: 'desc' }))

			expect(query.get('sort')).toBe('atk')
			expect(query.get('sortorder')).toBe('desc')
			expect(query.get('atk')).toBe('gte0')
		})

		it('should drop the cards without DEF when sorting by DEF', () => {
			expect(params(buildCardQuery({ sort: 'def' })).get('def')).toBe('gte0')
		})

		it('should drop the cards without level when sorting by level', () => {
			expect(params(buildCardQuery({ sort: 'level' })).get('level')).toBe(
				'gte1',
			)
		})

		it('should send nothing extra when sorting by name', () => {
			const query = params(buildCardQuery({ sort: 'name' }))

			expect([...query.keys()]).toEqual(['sort'])
		})

		it('should keep the exact level the user chose instead of the floor', () => {
			const query = params(buildCardQuery({ sort: 'level', level: 4 }))

			expect(query.get('level')).toBe('4')
		})

		it('should not touch a Spell Card list', () => {
			const query = params(buildCardQuery({ sort: 'atk', type: 'Spell Card' }))

			expect(query.has('atk')).toBe(false)
		})

		it('should combine with the other filters and the pagination', () => {
			const query = params(
				buildCardQuery({
					sort: 'atk',
					attribute: 'DARK',
					banlist: 'tcg',
					num: 20,
					offset: 40,
				}),
			)

			expect(query.get('atk')).toBe('gte0')
			expect(query.get('attribute')).toBe('DARK')
			expect(query.get('banlist')).toBe('tcg')
			expect(query.get('num')).toBe('20')
			expect(query.get('offset')).toBe('40')
		})
	})
})
