import { useNavigate } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { Search, X } from 'lucide-react'
import {
	type KeyboardEvent,
	type Ref,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from 'react'
import { Input } from '@/components/ui/input'
import {
	MIN_SUGGESTION_CHARS,
	useCardSuggestions,
} from '@/hooks/useCardSuggestions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePresence } from '@/hooks/usePresence'
import { useSearchHistory } from '@/hooks/useSearchHistory'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import type { Card } from '@/types/card'
import SearchHistoryOptions from './SearchHistoryOptions'

interface SearchBarProps {
	// Permite ao Header focar o input direto no clique da lupa (mobile).
	ref?: Ref<HTMLInputElement>
	className?: string
}

const DEBOUNCE_MS = 300

// O que o popup mostra agora: sugestões de carta (2+ letras) ou o histórico (campo vazio).
interface PopupView {
	kind: 'suggestions' | 'history'
	suggestions: Card[]
	terms: string[]
}

// Destaca em negrito o trecho do nome que casa com o que foi digitado.
const HighlightedName = ({ name, term }: { name: string; term: string }) => {
	const needle = term.trim().toLowerCase()
	const start = needle ? name.toLowerCase().indexOf(needle) : -1
	if (start === -1) return <>{name}</>

	const end = start + needle.length
	return (
		<>
			{name.slice(0, start)}
			<strong className='font-semibold'>{name.slice(start, end)}</strong>
			{name.slice(end)}
		</>
	)
}

const SearchBar = ({ ref, className }: SearchBarProps) => {
	const { term, setTerm } = useSearchTerm()
	const history = useSearchHistory()
	const navigate = useNavigate()
	const listboxId = useId()

	const [inputValue, setInputValue] = useState(term)
	const [isOpen, setIsOpen] = useState(false)
	const [activeIndex, setActiveIndex] = useState(-1)

	// O Header (mobile) recebe `ref` para focar o campo; o botão de limpar também precisa focá-lo.
	// Um callback guarda o nó aqui e repassa ao `ref` de fora.
	const inputRef = useRef<HTMLInputElement | null>(null)
	const setInputRef = useCallback(
		(node: HTMLInputElement | null) => {
			inputRef.current = node
			if (typeof ref === 'function') ref(node)
			else if (ref) ref.current = node
		},
		[ref],
	)

	// Um único valor "assentado" alimenta o filtro do grid e as sugestões:
	// digitar rápido não dispara nenhuma das duas a cada tecla.
	const debouncedValue = useDebouncedValue(inputValue, DEBOUNCE_MS)

	useEffect(() => {
		setTerm(debouncedValue)
	}, [debouncedValue, setTerm])

	const { data: suggestions = [] } = useCardSuggestions(debouncedValue)

	// As sugestões vêm do termo "assentado": se o campo já voltou a ter menos de
	// 2 caracteres, esconde a lista antiga em vez de mostrar resultado velho.
	const canSuggest = inputValue.trim().length >= MIN_SUGGESTION_CHARS
	// O histórico só aparece com o campo vazio: com 1 letra não há o que sugerir nem o que filtrar.
	const view: PopupView['kind'] | null =
		canSuggest && suggestions.length > 0
			? 'suggestions'
			: inputValue.trim() === '' && history.terms.length > 0
				? 'history'
				: null

	// No histórico há uma opção a mais: "Limpar histórico", depois dos termos.
	const optionCount =
		view === 'suggestions'
			? suggestions.length
			: view === 'history'
				? history.terms.length + 1
				: 0

	const isListVisible = isOpen && view !== null
	const highlighted =
		isListVisible && activeIndex < optionCount ? activeIndex : -1

	// O popup é montado por `usePresence` para a SAÍDA também animar: depois que fecha, ele ainda
	// fica na tela por alguns ms. Nesse tempo o conteúdo já pode ter mudado (o histórico foi
	// limpo, o campo recebeu texto), então o último conteúdo mostrado é guardado e redesenhado,
	// em vez de piscar vazio.
	const popup = usePresence(isListVisible)
	const lastView = useRef<PopupView | null>(null)
	if (isListVisible && view) {
		lastView.current = { kind: view, suggestions, terms: history.terms }
	}
	const shown = lastView.current

	const optionId = (index: number) => `${listboxId}-${index}`

	const closeList = () => {
		setIsOpen(false)
		setActiveIndex(-1)
	}

	// Aplica uma busca na hora (sem esperar o debounce) e a põe no histórico.
	const applySearch = (value: string) => {
		setInputValue(value)
		setTerm(value)
		history.add(value)
		closeList()
	}

	const selectCard = (card: Card) => {
		history.add(card.name)
		closeList()
		navigate({ to: '/card/$id', params: { id: String(card.id) } })
	}

	// Esvazia o campo e o filtro do grid na hora (sem esperar o debounce) e devolve o foco: quem
	// limpa quase sempre vai digitar outra busca. Com o campo vazio e focado, o histórico reabre.
	const clearInput = () => {
		setInputValue('')
		setTerm('')
		setActiveIndex(-1)
		setIsOpen(true)
		inputRef.current?.focus()
	}

	const clearHistory = () => {
		history.clear()
		closeList()
	}

	const chooseOption = (index: number) => {
		if (view === 'suggestions') {
			selectCard(suggestions[index])
		} else if (index < history.terms.length) {
			applySearch(history.terms[index])
		} else {
			clearHistory()
		}
	}

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		switch (event.key) {
			case 'ArrowDown':
				if (optionCount === 0) return
				event.preventDefault()
				setIsOpen(true)
				setActiveIndex(isListVisible ? (highlighted + 1) % optionCount : 0)
				break
			case 'ArrowUp':
				if (!isListVisible) return
				event.preventDefault()
				setActiveIndex(highlighted <= 0 ? optionCount - 1 : highlighted - 1)
				break
			case 'Delete':
				// Tira do histórico o termo marcado (o equivalente do X do mouse). Só ali: nas
				// sugestões, e com a opção "Limpar histórico" marcada, o Delete segue editando o texto.
				if (
					view !== 'history' ||
					highlighted < 0 ||
					highlighted >= history.terms.length
				)
					return
				event.preventDefault()
				history.remove(history.terms[highlighted])
				setActiveIndex(Math.min(highlighted, history.terms.length - 2))
				break
			case 'Enter':
				if (highlighted >= 0) {
					event.preventDefault()
					chooseOption(highlighted)
				} else {
					// Nada marcado: aplica a busca na hora, sem esperar o debounce
					applySearch(inputValue)
				}
				break
			case 'Escape':
				if (isListVisible) {
					// Só fecha a lista; o Header (mobile) não deve fechar a busca junto
					event.preventDefault()
					event.stopPropagation()
					closeList()
				}
				break
		}
	}

	return (
		<div className='relative flex max-w-256 flex-1'>
			<label
				className={cn(
					'flex flex-1 items-center gap-xs rounded-full bg-transparent px-md py-xs text-muted-foreground cursor-pointer',
					className,
				)}
			>
				<Search className='h-4 w-4 shrink-0' aria-hidden='true' />
				<div className='relative flex min-w-0 flex-1 items-center'>
					<Input
						ref={setInputRef}
						type='search'
						role='combobox'
						aria-label='Buscar cartas'
						aria-autocomplete='list'
						aria-expanded={isListVisible}
						aria-controls={isListVisible ? listboxId : undefined}
						aria-activedescendant={
							highlighted >= 0 ? optionId(highlighted) : undefined
						}
						autoComplete='off'
						value={inputValue}
						onChange={(e) => {
							setInputValue(e.target.value)
							setIsOpen(true)
							setActiveIndex(-1)
						}}
						onFocus={() => setIsOpen(true)}
						// Depois do Esc o campo continua focado: clicar nele de novo não dispara o
						// `onFocus`, então o clique também reabre a lista.
						onClick={() => setIsOpen(true)}
						onBlur={closeList}
						onKeyDown={handleKeyDown}
						placeholder='Buscar cartas...'
						// `pr-9`: reserva o lugar do botão de limpar, para o texto não ir por baixo dele.
						className='w-full rounded-full bg-input pr-9 text-sm text-text placeholder:text-text-muted outline-none focus-visible:ring-1 ring-accent transition-shadow duration-(--dur-short) ease-(--ease-out) [&::-webkit-search-cancel-button]:appearance-none'
					/>
					{inputValue !== '' && (
						// O mousedown é cancelado para o campo não perder o foco (o `onBlur` fecharia a
						// lista); quem foca de volta é o `clearInput`, para o caso de o campo já estar sem foco.
						<button
							type='button'
							aria-label='Limpar busca'
							onMouseDown={(event) => event.preventDefault()}
							onClick={clearInput}
							className='fade-in absolute right-xs grid size-6 cursor-pointer place-items-center rounded-full text-ink-2 transition-colors duration-(--dur-short) ease-(--ease-out) hover:bg-paper-3 hover:text-ink'
						>
							<X className='size-3.5' aria-hidden='true' />
						</button>
					)}
				</div>
			</label>

			{popup.mounted && shown && (
				<>
					{/* Avisa o leitor de tela que a lista abriu (o foco continua no campo) */}
					{isListVisible && (
						<span role='status' className='sr-only'>
							{shown.kind === 'history'
								? `${shown.terms.length} buscas recentes`
								: `${shown.suggestions.length} sugestões disponíveis`}
						</span>
					)}
					{/* Fechando, a lista ainda está na tela animando a saída: sai da árvore de
					    acessibilidade e não recebe clique já no 1º instante (`aria-hidden` + `inert`). */}
					<ul
						id={listboxId}
						role='listbox'
						aria-label={
							shown.kind === 'history'
								? 'Buscas recentes'
								: 'Sugestões de cartas'
						}
						aria-hidden={!isListVisible || undefined}
						inert={!isListVisible}
						data-state={popup.state}
						className='menu-pop absolute top-full left-0 z-50 mt-xs w-full min-w-64 origin-top rounded-card border border-rule bg-popover p-xs text-popover-foreground shadow-menu lg:min-w-80'
					>
						{shown.kind === 'history' ? (
							<SearchHistoryOptions
								terms={shown.terms}
								highlighted={highlighted}
								optionId={optionId}
								onPick={applySearch}
								onRemove={history.remove}
								onClear={clearHistory}
								onHover={setActiveIndex}
							/>
						) : (
							shown.suggestions.map((card, index) => (
								// O foco fica no input (aria-activedescendant), então o mouse
								// não pode roubá-lo: o mousedown é cancelado e o clique seleciona.
								<li
									key={card.id}
									id={optionId(index)}
									role='option'
									aria-selected={index === highlighted}
									onMouseDown={(event) => event.preventDefault()}
									onMouseEnter={() => setActiveIndex(index)}
									onClick={() => selectCard(card)}
									className={cn(
										'flex cursor-pointer flex-col rounded-input px-sm py-xs',
										index === highlighted && 'bg-paper-3',
									)}
								>
									<span className='truncate text-sm text-ink'>
										<HighlightedName name={card.name} term={inputValue} />
									</span>
									<span
										aria-hidden='true'
										className='truncate text-sm text-ink-2'
									>
										{card.type}
									</span>
								</li>
							))
						)}
					</ul>
				</>
			)}
		</div>
	)
}

export default SearchBar
