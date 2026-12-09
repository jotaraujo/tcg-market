import type { BanStatus, Card } from '@/types/card'
import type { SortOrder } from '@/types/filters'

// A banlist vigente existe em dois formatos oficiais. (A API também aceita `goat`, um
// formato antigo, que não entra no produto.)
export const BAN_FORMATS = ['tcg', 'ocg'] as const
export type BanFormat = (typeof BAN_FORMATS)[number]

export const DEFAULT_BAN_FORMAT: BanFormat = 'tcg'

export const BAN_FORMAT_LABELS: Record<BanFormat, string> = {
	tcg: 'TCG',
	ocg: 'OCG',
}

export const BAN_STATUS_LABELS: Record<BanStatus, string> = {
	Forbidden: 'Proibida',
	Limited: 'Limitada',
	'Semi-Limited': 'Semi-limitada',
}

// O formato vem da URL (`/banlist?format=ocg`), que qualquer pessoa pode editar:
// qualquer coisa fora dos formatos conhecidos cai no padrão em vez de virar erro.
export const parseBanFormat = (value: unknown): BanFormat =>
	BAN_FORMATS.find((format) => format === value) ?? DEFAULT_BAN_FORMAT

// O status é SEMPRE o do formato escolhido: uma carta pode ter só `ban_tcg`, e na aba
// OCG ela não tem restrição.
export const getBanStatus = (
	card: Pick<Card, 'banlist_info'>,
	format: BanFormat,
): BanStatus | null => card.banlist_info?.[`ban_${format}`] ?? null

// Gravidade de cada status: quanto maior, mais restrita. A API não ordena nem filtra por
// status, então isso é feito aqui, em memória (a banlist inteira tem ~250 cartas).
const BAN_STATUS_RANK: Record<BanStatus, number> = {
	'Semi-Limited': 1,
	Limited: 2,
	Forbidden: 3,
}

// A ordenação por banimento é um "campo" a mais no dropdown de ordenar, com a mesma
// direção das outras: `desc` vai da mais restrita (proibida) à menos (semi-limitada).
export const BAN_SORT_FIELD = 'ban'
export const DEFAULT_BAN_SORT_ORDER: SortOrder = 'desc'

export const BAN_SORT_OPTIONS = [{ value: BAN_SORT_FIELD, label: 'Banimento' }]

export const BAN_SORT_ORDER_LABELS: Record<SortOrder, string> = {
	desc: 'Mais restritas',
	asc: 'Menos restritas',
}

export const filterByBanStatus = <T extends Pick<Card, 'banlist_info'>>(
	cards: T[],
	format: BanFormat,
	status?: BanStatus,
): T[] =>
	status ? cards.filter((card) => getBanStatus(card, format) === status) : cards

// Estável: dentro do mesmo status a ordem que chegou (por nome, pedida à API) se mantém.
// Quem não tem status neste formato vai sempre para o fim, em qualquer direção.
export const sortByBanStatus = <T extends Pick<Card, 'banlist_info'>>(
	cards: T[],
	format: BanFormat,
	order: SortOrder,
): T[] => {
	const direction = order === 'asc' ? 1 : -1
	const rankOf = (card: T) => {
		const status = getBanStatus(card, format)
		return status === null ? null : BAN_STATUS_RANK[status]
	}

	return [...cards].sort((a, b) => {
		const rankA = rankOf(a)
		const rankB = rankOf(b)
		if (rankA === rankB) return 0
		if (rankA === null) return 1
		if (rankB === null) return -1
		return (rankA - rankB) * direction
	})
}

// Da mais para a menos restrita, como o filtro de status as lista.
export const BAN_STATUS_OPTIONS: { value: BanStatus; label: string }[] = [
	{ value: 'Forbidden', label: BAN_STATUS_LABELS.Forbidden },
	{ value: 'Limited', label: BAN_STATUS_LABELS.Limited },
	{ value: 'Semi-Limited', label: BAN_STATUS_LABELS['Semi-Limited'] },
]

export const isBanStatus = (value: unknown): value is BanStatus =>
	BAN_STATUS_OPTIONS.some((option) => option.value === value)
