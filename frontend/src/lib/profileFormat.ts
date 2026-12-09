import type { AuthProvider } from '@/types/auth'

export const PROVIDER_LABELS: Record<AuthProvider, string> = {
	google: 'Google',
	email: 'E-mail e senha',
}

/**
 * Iniciais para o avatar sem foto: primeira letra da primeira e da última palavra
 * ("João Paulo" -> "JP"); com uma palavra só, as duas primeiras ("ana@x.co" -> "AN").
 */
export const getInitials = (label: string | null | undefined): string => {
	const words = (label ?? '').split(/\s+/).filter(Boolean)
	if (words.length === 0) return '?'

	// Array.from separa por caractere de verdade; slice(0, 2) cortaria um emoji ao meio.
	const first = Array.from(words[0])
	const letters =
		words.length === 1
			? first.slice(0, 2)
			: [first[0], Array.from(words[words.length - 1])[0]]

	return letters.join('').toLocaleUpperCase('pt-BR')
}

const MEMBER_SINCE = new Intl.DateTimeFormat('pt-BR', {
	month: 'short',
	year: 'numeric',
})

/** "dez. de 2026" a partir de um ISO 8601; null se faltar ou não for uma data. */
export const formatMemberSince = (
	iso: string | null | undefined,
): string | null => {
	if (!iso) return null
	const date = new Date(iso)
	return Number.isNaN(date.getTime()) ? null : MEMBER_SINCE.format(date)
}
