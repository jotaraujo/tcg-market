import forbiddenIcon from '@/assets/forbidden-icon.svg'
import limitedIcon from '@/assets/limited-icon.svg'
import semiLimitedIcon from '@/assets/semi-limited-icon.svg'
import { BAN_STATUS_LABELS } from '@/lib/banlist'
import type { BanStatus } from '@/types/card'

const ICONS: Record<BanStatus, string> = {
	Forbidden: forbiddenIcon,
	Limited: limitedIcon,
	'Semi-Limited': semiLimitedIcon,
}

interface BanStatusIconProps {
	status: BanStatus
	className?: string
}

// O selo oficial (0, 1 ou 2 cópias). Sem texto na tela, o significado vai no `alt`
// (leitor de tela) e no `title` (quem passa o mouse).
const BanStatusIcon = ({ status, className }: BanStatusIconProps) => (
	<img
		src={ICONS[status]}
		alt={BAN_STATUS_LABELS[status]}
		title={BAN_STATUS_LABELS[status]}
		className={className}
	/>
)

export default BanStatusIcon
