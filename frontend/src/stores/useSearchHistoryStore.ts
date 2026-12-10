import { create } from 'zustand'
import {
	createJSONStorage,
	type StateStorage,
	persist,
} from 'zustand/middleware'
import { addTerm, removeTerm, sanitizeHistory } from '@/lib/searchHistory'

export const SEARCH_HISTORY_STORAGE_KEY = 'tcg-search-history'

interface SearchHistoryState {
	terms: string[]
	add: (term: string) => void
	remove: (term: string) => void
	clear: () => void
}

// O histórico é um extra: ler ou gravar no localStorage nunca pode quebrar a busca. O `persist` do
// zustand NÃO engole o erro de `setItem` (cota cheia, aba privada, storage bloqueado): ele subiria
// por `add()`. Aqui o erro é descartado e o histórico segue na memória até a página fechar.
const safeLocalStorage: StateStorage = {
	getItem: (name) => {
		try {
			return localStorage.getItem(name)
		} catch {
			return null
		}
	},
	setItem: (name, value) => {
		try {
			localStorage.setItem(name, value)
		} catch {
			// sem espaço ou sem permissão: continua só na memória
		}
	},
	removeItem: (name) => {
		try {
			localStorage.removeItem(name)
		} catch {
			// idem
		}
	},
}

// Guardado só no navegador (localStorage): vale para quem está logado ou não e não acompanha a
// conta em outro aparelho.
export const useSearchHistoryStore = create<SearchHistoryState>()(
	persist(
		(set, get) => ({
			terms: [],
			add: (term) => {
				const current = get().terms
				const terms = addTerm(current, term)
				// O `persist` regrava o disco a cada `set`, até com o mesmo estado: termo inválido
				// (a regra devolve a mesma lista) nem chega a chamar `set`.
				if (terms !== current) set({ terms })
			},
			remove: (term) =>
				set((state) => ({ terms: removeTerm(state.terms, term) })),
			clear: () => set({ terms: [] }),
		}),
		{
			name: SEARCH_HISTORY_STORAGE_KEY,
			version: 1,
			storage: createJSONStorage(() => safeLocalStorage),
			// Só os dados vão para o disco, nunca as funções.
			partialize: (state) => ({ terms: state.terms }),
			// O que veio do disco não é confiável: passa pela mesma limpeza das regras.
			merge: (persisted, current) => ({
				...current,
				terms: sanitizeHistory(
					(persisted as { terms?: unknown } | null)?.terms,
				),
			}),
		},
	),
)
