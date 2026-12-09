import type { CardRace, CardType } from '@/types/card'
import { CARD_RACES } from '@/types/card'
import type {
	CardFilters,
	SelectableFilters,
	SortField,
	SortOrder,
} from '@/types/filters'
import { RACE_OPTIONS } from '@/types/filters'
import { DEFAULT_SORT_ORDER } from './sortOrder'

type FilterKey = keyof SelectableFilters

// Spell e Trap não têm atributo nem nível: filtrar por eles junto com esses
// tipos nunca devolve cartas (a API responde "nenhuma carta").
export const isSpellOrTrap = (type?: CardType) =>
	type === 'Spell Card' || type === 'Trap Card'

// A raça depende do tipo: "Quick-Play" só existe em Spell, "Counter" só em Trap
// e "Dragon" só em monstros. Sem tipo escolhido, vale qualquer uma.
export const raceOptionsFor = (type?: CardType): readonly CardRace[] => {
	if (type === 'Spell Card') return CARD_RACES.spell
	if (type === 'Trap Card') return CARD_RACES.trap
	if (type) return CARD_RACES.monster
	return RACE_OPTIONS
}

// Aplica a mudança de um select e devolve um objeto NOVO, já sem os filtros
// que deixaram de fazer sentido. `raw` é o value do <select>; '' = "Todos".
export const setFilter = (
	filters: SelectableFilters,
	key: FilterKey,
	raw: string,
): SelectableFilters => {
	const next: SelectableFilters = { ...filters }

	if (raw === '') {
		delete next[key]
		// A direção não vive sem o campo ("Padrão" volta a ordenação ao normal).
		if (key === 'sort') delete next.sortorder
	} else if (key === 'sort') {
		// Cada campo começa na sua direção padrão, nunca herda a do campo anterior.
		next.sort = raw as SortField
		next.sortorder = DEFAULT_SORT_ORDER[next.sort]
	} else if (key === 'level') {
		next.level = Number(raw)
	} else {
		// O valor vem de um <select> montado com as próprias listas de opções.
		Object.assign(next, { [key]: raw })
	}

	if (key === 'type') {
		if (isSpellOrTrap(next.type)) {
			delete next.attribute
			delete next.level
		}
		if (next.race && !raceOptionsFor(next.type).includes(next.race)) {
			delete next.race
		}
	}

	return next
}

// Ordenar por ATK, DEF ou nível só faz sentido para quem tem o campo: Spells e Traps não
// têm nenhum deles, e Link Monsters não têm DEF nem nível. A API aceita comparações
// (`atk=gte0`) e deixa de fora quem não tem o campo, então a lista nem chega com essas
// cartas misturadas (em ordem crescente elas abririam a lista inteira).
// O nome não está aqui de propósito: toda carta tem nome, então não há o que cortar.
const STAT_SORT_FLOOR: Partial<
	Record<SortField, { key: 'atk' | 'def' | 'level'; value: string }>
> = {
	atk: { key: 'atk', value: 'gte0' },
	def: { key: 'def', value: 'gte0' },
	level: { key: 'level', value: 'gte1' },
}

// Alarga o tipo (CardRace) para poder perguntar por qualquer raça, não só as de monstro.
const MONSTER_RACES: readonly CardRace[] = CARD_RACES.monster

// Devolve o parâmetro extra da consulta, ou `undefined` quando não deve restringir.
export const statSortFloor = (
	filters: Pick<CardFilters, 'sort' | 'type' | 'race' | 'level'>,
) => {
	const { sort, type, race, level } = filters
	if (!sort) return undefined
	// Já pediu só Spell/Trap (pelo tipo ou por uma raça que só existe nelas): restringir
	// zeraria a lista, e ordenar essas cartas por um campo que não têm não muda nada.
	if (isSpellOrTrap(type)) return undefined
	if (race && !MONSTER_RACES.includes(race)) return undefined
	// O nível exato escolhido já exclui quem não tem nível; não o sobrescrevemos.
	if (sort === 'level' && level !== undefined) return undefined
	return STAT_SORT_FLOOR[sort]
}

// Inverte (ou define) a direção da ordenação atual. Sem campo escolhido não há o que inverter.
export const setSortOrder = (
	filters: SelectableFilters,
	order: SortOrder,
): SelectableFilters =>
	filters.sort ? { ...filters, sortorder: order } : filters

// A ordenação (campo e direção) não é um filtro: não conta como ativo e
// "Limpar filtros" a preserva.
const SORT_KEYS = ['sort', 'sortorder']

export const countActiveFilters = (filters: SelectableFilters): number =>
	Object.entries(filters).filter(
		([key, value]) => !SORT_KEYS.includes(key) && value !== undefined,
	).length

// Remove os filtros e mantém só a ordenação escolhida.
export const clearFilters = (filters: SelectableFilters): SelectableFilters =>
	filters.sort ? { sort: filters.sort, sortorder: filters.sortorder } : {}
