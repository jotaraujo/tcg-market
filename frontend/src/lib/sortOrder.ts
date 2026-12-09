import type { SortField, SortOrder } from '@/types/filters'

// Direção com que cada campo começa ao ser escolhido: o nome de A a Z e os números
// do maior para o menor (as cartas mais fortes no topo; ATK crescente começaria
// pelas Spells e Traps, que não têm ATK).
export const DEFAULT_SORT_ORDER: Record<SortField, SortOrder> = {
	name: 'asc',
	atk: 'desc',
	def: 'desc',
	level: 'desc',
}

export const flipSortOrder = (order: SortOrder): SortOrder =>
	order === 'asc' ? 'desc' : 'asc'
