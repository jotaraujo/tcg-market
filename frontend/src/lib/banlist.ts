import type { BanStatus, Card } from '@/types/card'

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
