import { History, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SearchHistoryOptionsProps {
	terms: string[]
	// Índice da opção marcada (setas do teclado ou mouse); -1 se nenhuma.
	highlighted: number
	optionId: (index: number) => string
	onPick: (term: string) => void
	onRemove: (term: string) => void
	onClear: () => void
	onHover: (index: number) => void
}

// As opções do histórico dentro do listbox do SearchBar: cada busca (com um X para tirá-la) e,
// por último, "Limpar histórico". Esta é a última OPÇÃO (índice `terms.length`), e não um botão
// solto, para dar para chegar nela só com as setas: o foco nunca sai do campo de busca.
//
// O mousedown é cancelado (como nas sugestões) para o clique não roubar o foco do input; sem
// isso o `onBlur` do campo fecharia a lista antes do clique contar.
const SearchHistoryOptions = ({
	terms,
	highlighted,
	optionId,
	onPick,
	onRemove,
	onClear,
	onHover,
}: SearchHistoryOptionsProps) => (
	<>
		<li
			role='presentation'
			className='px-sm pb-xs pt-xs text-sm font-medium text-ink-2'
		>
			Buscas recentes
		</li>
		{terms.map((term, index) => (
			<li
				key={term}
				id={optionId(index)}
				role='option'
				aria-selected={index === highlighted}
				onMouseDown={(event) => event.preventDefault()}
				onMouseEnter={() => onHover(index)}
				onClick={() => onPick(term)}
				className={cn(
					'flex cursor-pointer items-center gap-xs rounded-input px-sm py-xs transition-colors duration-(--dur-short) ease-(--ease-out)',
					index === highlighted && 'bg-paper-3',
				)}
			>
				<History className='size-4 shrink-0 text-ink-2' aria-hidden='true' />
				<span className='min-w-0 flex-1 truncate text-sm text-ink'>{term}</span>
				{/* Pelo teclado, a remoção é a tecla Delete na opção marcada; o botão é do mouse. */}
				<button
					type='button'
					tabIndex={-1}
					aria-label={`Remover ${term} do histórico`}
					onMouseDown={(event) => event.preventDefault()}
					onClick={(event) => {
						// O clique no X não pode também buscar o termo (o <li> escuta o clique).
						event.stopPropagation()
						onRemove(term)
					}}
					className='grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-ink-2 transition-colors duration-(--dur-short) ease-(--ease-out) hover:bg-paper-2 hover:text-ink'
				>
					<X className='size-3.5' aria-hidden='true' />
				</button>
			</li>
		))}
		<li
			id={optionId(terms.length)}
			role='option'
			aria-selected={terms.length === highlighted}
			onMouseDown={(event) => event.preventDefault()}
			onMouseEnter={() => onHover(terms.length)}
			onClick={onClear}
			className={cn(
				'mt-xs cursor-pointer rounded-input border-t border-rule px-sm py-xs text-sm text-ink-2 transition-colors duration-(--dur-short) ease-(--ease-out)',
				terms.length === highlighted && 'bg-paper-3 text-ink',
			)}
		>
			Limpar histórico
		</li>
	</>
)

export default SearchHistoryOptions
