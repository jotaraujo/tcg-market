import { cn } from '@/lib/utils'

interface SegmentedControlProps<T extends string> {
	// Nome acessível do grupo ("Formato da banlist")
	label: string
	options: { value: T; label: string }[]
	value: T
	onChange: (value: T) => void
}

// Poucas opções que se excluem entre si e trocam a lista toda: um controle segmentado, não
// um select. `aria-pressed` diz ao leitor de tela qual está ativa (a cor só reforça).
const SegmentedControl = <T extends string>({
	label,
	options,
	value,
	onChange,
}: SegmentedControlProps<T>) => (
	<div
		role='group'
		aria-label={label}
		className='inline-flex w-fit max-w-full overflow-x-auto rounded-pill border border-rule bg-paper-2 p-2xs scrollbar-hide'
	>
		{options.map((option) => {
			const isActive = option.value === value
			return (
				<button
					key={option.value}
					type='button'
					aria-pressed={isActive}
					onClick={() => onChange(option.value)}
					className={cn(
						'h-10 min-w-20 shrink-0 cursor-pointer whitespace-nowrap rounded-pill px-md text-sm font-medium outline-hidden transition-[background-color,color] duration-(--dur-short) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
						isActive
							? 'bg-primary text-primary-foreground'
							: 'text-ink-2 hover:bg-paper-3 hover:text-ink',
					)}
				>
					{option.label}
				</button>
			)
		})}
	</div>
)

export default SegmentedControl
