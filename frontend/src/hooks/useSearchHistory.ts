import { useSearchHistoryStore } from '@/stores/useSearchHistoryStore'

// Componentes usam este hook, nunca o store: mesma porta de entrada do `useSearchTerm`, para
// trocar o localStorage pela conta do usuário (Phase 2) sem mexer na tela.
export const useSearchHistory = () => {
	const terms = useSearchHistoryStore((state) => state.terms)
	const add = useSearchHistoryStore((state) => state.add)
	const remove = useSearchHistoryStore((state) => state.remove)
	const clear = useSearchHistoryStore((state) => state.clear)

	return { terms, add, remove, clear }
}
