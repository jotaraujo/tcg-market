import { BAN_FORMAT_LABELS, BAN_FORMATS, type BanFormat } from '@/lib/banlist'
import { cn } from '@/lib/utils'

interface BanFormatToggleProps {
	format: BanFormat
	onChange: (format: BanFormat) => void
}

// Duas opções que se excluem e trocam a lista toda: um controle segmentado, não um
// select. `aria-pressed` diz ao leitor de tela qual está ativa (a cor só reforça).
const BanFormatToggle = ({ format, onChange }: BanFormatToggleProps) => (
	<div
		role='group'
		aria-label='Formato da banlist'
		className='inline-flex w-fit rounded-pill border border-rule bg-paper-2 p-2xs'
	>
		{BAN_FORMATS.map((option) => {
			const isActive = option === format
			return (
				<button
					key={option}
					type='button'
					aria-pressed={isActive}
					onClick={() => onChange(option)}
					className={cn(
						'h-10 min-w-20 cursor-pointer rounded-pill px-md text-sm font-medium outline-hidden transition-[background-color,color] duration-(--dur-short) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
						isActive
							? 'bg-primary text-primary-foreground'
							: 'text-ink-2 hover:bg-paper-3 hover:text-ink',
					)}
				>
					{BAN_FORMAT_LABELS[option]}
				</button>
			)
		})}
	</div>
)

export default BanFormatToggle
