import { describe, expect, it } from 'vitest'
import {
	clearFilters,
	countActiveFilters,
	raceOptionsFor,
	setFilter,
	setSortOrder,
	statSortFloor,
} from '@/lib/filterRules'

describe('setFilter', () => {
	it('should set a value on an empty filter object', () => {
		expect(setFilter({}, 'attribute', 'WATER')).toEqual({ attribute: 'WATER' })
	})

	it('should not mutate the previous filters', () => {
		const previous = { attribute: 'WATER' }
		setFilter(previous, 'attribute', 'FIRE')
		expect(previous).toEqual({ attribute: 'WATER' })
	})

	it('should remove the key when the value is empty ("Todos")', () => {
		expect(
			setFilter({ attribute: 'WATER', sort: 'atk' }, 'attribute', ''),
		).toEqual({
			sort: 'atk',
		})
	})

	it('should store the level as a number', () => {
		expect(setFilter({}, 'level', '4')).toEqual({ level: 4 })
	})

	describe('direção da ordenação', () => {
		it.each([
			['name', 'asc'],
			['atk', 'desc'],
			['def', 'desc'],
			['level', 'desc'],
		] as const)('should start sorting by %s as %s', (field, order) => {
			expect(setFilter({}, 'sort', field)).toEqual({
				sort: field,
				sortorder: order,
			})
		})

		it('should restart from the default order when the sort field changes', () => {
			// 'name' invertido (desc) não deve vazar para o ATK, que começa em desc,
			// nem 'atk' invertido (asc) para o nome.
			expect(
				setFilter({ sort: 'atk', sortorder: 'asc' }, 'sort', 'level'),
			).toEqual({ sort: 'level', sortorder: 'desc' })
			expect(
				setFilter({ sort: 'level', sortorder: 'desc' }, 'sort', 'name'),
			).toEqual({ sort: 'name', sortorder: 'asc' })
		})

		it('should drop the order together with the sort ("Padrão")', () => {
			expect(
				setFilter(
					{ type: 'Effect Monster', sort: 'atk', sortorder: 'desc' },
					'sort',
					'',
				),
			).toEqual({ type: 'Effect Monster' })
		})

		it('should not touch the sort order when another filter changes', () => {
			expect(
				setFilter({ sort: 'name', sortorder: 'desc' }, 'attribute', 'WATER'),
			).toEqual({ sort: 'name', sortorder: 'desc', attribute: 'WATER' })
		})
	})

	describe('regras entre tipo, atributo, nível e raça', () => {
		it('should clear attribute and level when a Spell Card type is chosen', () => {
			const next = setFilter(
				{ attribute: 'WATER', level: 4, sort: 'atk' },
				'type',
				'Spell Card',
			)
			expect(next).toEqual({ type: 'Spell Card', sort: 'atk' })
		})

		it('should clear attribute and level when a Trap Card type is chosen', () => {
			const next = setFilter(
				{ attribute: 'DARK', level: 8 },
				'type',
				'Trap Card',
			)
			expect(next).toEqual({ type: 'Trap Card' })
		})

		it('should keep attribute and level when a monster type is chosen', () => {
			const next = setFilter(
				{ attribute: 'WATER', level: 4 },
				'type',
				'Effect Monster',
			)
			expect(next).toEqual({
				type: 'Effect Monster',
				attribute: 'WATER',
				level: 4,
			})
		})

		it('should clear a race that does not exist for the new type', () => {
			const next = setFilter({ race: 'Dragon' }, 'type', 'Spell Card')
			expect(next).toEqual({ type: 'Spell Card' })
		})

		it('should keep a race that is valid for the new type', () => {
			expect(setFilter({ race: 'Quick-Play' }, 'type', 'Spell Card')).toEqual({
				type: 'Spell Card',
				race: 'Quick-Play',
			})
			expect(setFilter({ race: 'Dragon' }, 'type', 'Effect Monster')).toEqual({
				type: 'Effect Monster',
				race: 'Dragon',
			})
		})

		it('should keep the race when the type goes back to "Todos"', () => {
			expect(
				setFilter({ type: 'Spell Card', race: 'Field' }, 'type', ''),
			).toEqual({ race: 'Field' })
		})
	})
})

describe('setSortOrder', () => {
	it('should change the order of the current sort', () => {
		expect(setSortOrder({ sort: 'name', sortorder: 'asc' }, 'desc')).toEqual({
			sort: 'name',
			sortorder: 'desc',
		})
	})

	it('should keep the other filters', () => {
		expect(
			setSortOrder({ type: 'Effect Monster', sort: 'atk' }, 'asc'),
		).toEqual({ type: 'Effect Monster', sort: 'atk', sortorder: 'asc' })
	})

	it('should do nothing when there is no sort field', () => {
		// Direção sem campo não significa nada e a API a ignoraria de forma imprevisível.
		expect(setSortOrder({ attribute: 'WATER' }, 'desc')).toEqual({
			attribute: 'WATER',
		})
	})

	it('should not mutate the previous filters', () => {
		const previous = { sort: 'name' as const, sortorder: 'asc' as const }
		setSortOrder(previous, 'desc')
		expect(previous).toEqual({ sort: 'name', sortorder: 'asc' })
	})
})

describe('raceOptionsFor', () => {
	it('should list only spell races for Spell Card', () => {
		const options = raceOptionsFor('Spell Card')
		expect(options).toContain('Quick-Play')
		expect(options).not.toContain('Dragon')
	})

	it('should list only trap races for Trap Card', () => {
		const options = raceOptionsFor('Trap Card')
		expect(options).toContain('Counter')
		expect(options).not.toContain('Quick-Play')
	})

	it('should list only monster races for a monster type', () => {
		const options = raceOptionsFor('Effect Monster')
		expect(options).toContain('Dragon')
		expect(options).not.toContain('Counter')
	})

	it('should list every race, without duplicates, when there is no type', () => {
		const options = raceOptionsFor(undefined)
		expect(options).toContain('Dragon')
		expect(options).toContain('Quick-Play')
		expect(options).toContain('Counter')
		expect(new Set(options).size).toBe(options.length)
	})
})

describe('countActiveFilters', () => {
	it('should count only the filters that are set', () => {
		expect(countActiveFilters({})).toBe(0)
		expect(countActiveFilters({ type: 'Effect Monster', level: 4 })).toBe(2)
	})

	it('should not count the sort order as a filter', () => {
		expect(countActiveFilters({ sort: 'atk' })).toBe(0)
		expect(countActiveFilters({ sort: 'atk', sortorder: 'desc' })).toBe(0)
	})
})

describe('clearFilters', () => {
	it('should drop every filter but keep the sort order', () => {
		expect(
			clearFilters({ type: 'Effect Monster', level: 4, sort: 'atk' }),
		).toEqual({ sort: 'atk' })
	})

	it('should keep the direction of the sort as well', () => {
		expect(clearFilters({ level: 4, sort: 'name', sortorder: 'desc' })).toEqual(
			{ sort: 'name', sortorder: 'desc' },
		)
	})

	it('should return an empty object when there is no sort order', () => {
		expect(clearFilters({ attribute: 'WATER' })).toEqual({})
	})
})

describe('statSortFloor', () => {
	// Ordenar por ATK/DEF/Nível não faz sentido para quem não tem o campo: a API
	// aceita comparações (gte) e deixa de fora as cartas sem ele.
	it.each([
		['atk', { key: 'atk', value: 'gte0' }],
		['def', { key: 'def', value: 'gte0' }],
		['level', { key: 'level', value: 'gte1' }],
	] as const)('should leave out cards without %s when sorting by it', (sort, expected) => {
		expect(statSortFloor({ sort })).toEqual(expected)
	})

	it('should not restrict anything when sorting by name', () => {
		expect(statSortFloor({ sort: 'name' })).toBeUndefined()
	})

	it('should not restrict anything without a sort', () => {
		expect(statSortFloor({})).toBeUndefined()
		expect(statSortFloor({ type: 'Effect Monster' })).toBeUndefined()
	})

	it.each([
		'Spell Card',
		'Trap Card',
	] as const)('should not restrict when the type is already %s (it would empty the list)', (type) => {
		expect(statSortFloor({ sort: 'atk', type })).toBeUndefined()
		expect(statSortFloor({ sort: 'level', type })).toBeUndefined()
	})

	it.each([
		'Quick-Play',
		'Field',
		'Counter',
	] as const)('should not restrict when the race "%s" only exists in Spell and Trap', (race) => {
		expect(statSortFloor({ sort: 'def', race })).toBeUndefined()
	})

	it('should still restrict when the race is a monster race', () => {
		expect(statSortFloor({ sort: 'atk', race: 'Dragon' })).toEqual({
			key: 'atk',
			value: 'gte0',
		})
	})

	it('should not override an exact level that was already chosen', () => {
		expect(statSortFloor({ sort: 'level', level: 4 })).toBeUndefined()
	})

	it('should keep restricting ATK and DEF when an exact level is chosen', () => {
		expect(statSortFloor({ sort: 'atk', level: 4 })).toEqual({
			key: 'atk',
			value: 'gte0',
		})
	})
})
