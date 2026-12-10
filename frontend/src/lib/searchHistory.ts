// Histórico de buscas do SearchBar: regras puras, sem React nem localStorage.
// O store (`stores/useSearchHistoryStore`) só guarda e persiste o que estas funções devolvem.
//
// O histórico é uma lista de termos, do mais recente para o mais antigo.

export const MAX_HISTORY_ITEMS = 8
// Mesmo mínimo das sugestões: com 1 letra a busca casa com milhares de cartas.
export const MIN_HISTORY_TERM_LENGTH = 2
// Passou disso não é uma busca de carta (colagem acidental). Recusa em vez de cortar: um termo
// cortado seria outra busca.
export const MAX_HISTORY_TERM_LENGTH = 80

// "Dark  Magician" e "dark magician" são a mesma busca.
const keyOf = (term: string) => term.toLowerCase()

/** Aparado e com espaços repetidos colapsados; `null` se não serve como termo do histórico. */
export function normalizeTerm(value: unknown): string | null {
	if (typeof value !== 'string') return null

	const term = value.replace(/\s+/g, ' ').trim()
	if (term.length < MIN_HISTORY_TERM_LENGTH) return null
	if (term.length > MAX_HISTORY_TERM_LENGTH) return null

	return term
}

/** Põe o termo no topo; se já existia (sem diferenciar maiúsculas), ele sobe em vez de duplicar. */
export function addTerm(history: string[], value: string): string[] {
	const term = normalizeTerm(value)
	if (!term) return history

	return [term, ...history.filter((item) => keyOf(item) !== keyOf(term))].slice(
		0,
		MAX_HISTORY_ITEMS,
	)
}

export function removeTerm(history: string[], value: string): string[] {
	return history.filter((item) => keyOf(item) !== keyOf(value))
}

/**
 * O localStorage é editável pelo usuário (e pode vir de uma versão antiga do app): tudo que é lido
 * de lá passa por aqui antes de entrar no estado. Qualquer formato inesperado vira lista vazia, e
 * itens inválidos ou repetidos são descartados, mantendo a ordem.
 */
export function sanitizeHistory(raw: unknown): string[] {
	if (!Array.isArray(raw)) return []

	const seen = new Set<string>()
	const history: string[] = []

	for (const item of raw) {
		const term = normalizeTerm(item)
		if (!term || seen.has(keyOf(term))) continue

		seen.add(keyOf(term))
		history.push(term)
		if (history.length === MAX_HISTORY_ITEMS) break
	}

	return history
}
