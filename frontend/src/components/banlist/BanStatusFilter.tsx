import SegmentedControl from '@/components/ui/SegmentedControl'
import type { BanStatus } from '@/types/card'

interface BanStatusFilterProps {
	// Sem status escolhido = "Todas"
	status?: BanStatus
	onChange: (status?: BanStatus) => void
}

// '' = todas. O SegmentedControl trabalha com strings; para fora, "todas" é `undefined`.
const ALL = ''

const OPTIONS: { value: BanStatus | typeof ALL; label: string }[] = [
	{ value: ALL, label: 'Todas' },
	{ value: 'Forbidden', label: 'Proibidas' },
	{ value: 'Limited', label: 'Limitadas' },
	{ value: 'Semi-Limited', label: 'Semi-limitadas' },
]

const BanStatusFilter = ({ status, onChange }: BanStatusFilterProps) => (
	<SegmentedControl
		label='Status na banlist'
		options={OPTIONS}
		value={status ?? ALL}
		onChange={(next) => onChange(next === ALL ? undefined : next)}
	/>
)

export default BanStatusFilter
