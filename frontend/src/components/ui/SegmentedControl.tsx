import type { CSSProperties } from 'react'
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
//
// A pílula colorida é UM elemento que desliza de uma opção para outra (em vez de cada botão
// trocar de cor). Por isso as colunas têm largura igual (`auto-cols-fr`): a posição vira só
// `índice × 100%` da largura dela, sem medir nada em JavaScript. E como a posição sai direto
// do `value`, a primeira renderização já nasce no lugar certo, sem deslizar do começo.
const SegmentedControl = <T extends string>({
	label,
	options,
	value,
	onChange,
}: SegmentedControlProps<T>) => {
	const activeIndex = Math.max(
		options.findIndex((option) => option.value === value),
		0,
	)

	return (
		<div
			role='group'
			aria-label={label}
			className='inline-flex w-fit max-w-full rounded-pill border border-rule bg-paper-2 p-2xs'
		>
			<div
				className='relative grid auto-cols-fr grid-flow-col'
				style={
					{
						'--segment-count': options.length,
						'--segment-index': activeIndex,
					} as CSSProperties
				}
			>
				<span
					aria-hidden='true'
					data-slot='segment-indicator'
					className='pointer-events-none absolute inset-y-0 left-0 w-[calc(100%/var(--segment-count))] translate-x-[calc(var(--segment-index)*100%)] rounded-pill bg-primary transition-transform duration-(--dur-short) ease-(--ease-out)'
				/>

				{options.map((option) => {
					const isActive = option.value === value
					return (
						<button
							key={option.value}
							type='button'
							aria-pressed={isActive}
							onClick={() => onChange(option.value)}
							className={cn(
								'relative h-10 min-w-20 cursor-pointer whitespace-nowrap rounded-pill px-md text-sm font-medium outline-hidden transition-[background-color,color,scale] duration-(--dur-short) ease-(--ease-out) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-[0.97]',
								isActive
									? 'text-primary-foreground'
									: 'text-ink-2 hover:bg-paper-3 hover:text-ink',
							)}
						>
							{option.label}
						</button>
					)
				})}
			</div>
		</div>
	)
}

export default SegmentedControl
