import SegmentedControl from '@/components/ui/SegmentedControl'
import { BAN_FORMAT_LABELS, BAN_FORMATS, type BanFormat } from '@/lib/banlist'

interface BanFormatToggleProps {
	format: BanFormat
	onChange: (format: BanFormat) => void
}

const OPTIONS = BAN_FORMATS.map((format) => ({
	value: format,
	label: BAN_FORMAT_LABELS[format],
}))

const BanFormatToggle = ({ format, onChange }: BanFormatToggleProps) => (
	<SegmentedControl
		label='Formato da banlist'
		options={OPTIONS}
		value={format}
		onChange={onChange}
	/>
)

export default BanFormatToggle
