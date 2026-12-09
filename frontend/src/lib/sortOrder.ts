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

// Texto da direção no botão da pílula "Ordenar", por campo. Ele diz o que a lista
// faz agora, então precisa ser lido sem ajuda de seta ou ícone.
export const SORT_ORDER_LABELS: Record<SortField, Record<SortOrder, string>> = {
	name: { asc: 'A → Z', desc: 'Z → A' },
	atk: { asc: 'Menor → maior', desc: 'Maior → menor' },
	def: { asc: 'Menor → maior', desc: 'Maior → menor' },
	level: { asc: 'Menor → maior', desc: 'Maior → menor' },
}

export const flipSortOrder = (order: SortOrder): SortOrder =>
	order === 'asc' ? 'desc' : 'asc'
