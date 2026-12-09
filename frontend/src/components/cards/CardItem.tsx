import { BAN_STATUS_LABELS } from '@/lib/banlist'
import { getCardPriceUsd } from '@/lib/pricing'
import type { BanStatus, Card, CardImage } from '@/types/card'

interface CardItemProps {
	card: Card
	image?: CardImage
	rate?: number
	// Cartas da primeira dobra: imagem carregada na hora (melhora o LCP).
	priority?: boolean
	// Só a página da banlist informa. O texto carrega o significado; a cor só reforça.
	banStatus?: BanStatus | null
}

// Do mais grave ao mais leve. O coração fica no canto direito, o status no esquerdo.
const BAN_BADGE_CLASSES: Record<BanStatus, string> = {
	Forbidden: 'border-danger text-danger',
	Limited: 'border-brand-hover text-ink',
	'Semi-Limited': 'border-rule text-ink-2',
}

const formatUsd = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
})

const formatBrl = new Intl.NumberFormat('pt-BR', {
	style: 'currency',
	currency: 'BRL',
})

const CardItem = ({
	card,
	image,
	rate,
	priority = false,
	banStatus = null,
}: CardItemProps) => {
	const imageUrl = image?.image_url_small
	const lastestSet = card.card_sets?.[card.card_sets.length - 1]
	const setName = lastestSet?.set_name ?? 'A ser lançado'

	const priceUsd = getCardPriceUsd(card)
	let priceLabel: React.ReactNode
	if (priceUsd === null) {
		priceLabel = <span className='text-base text-ink-2'>Sem preço</span>
	} else if (rate !== undefined) {
		priceLabel = (
			<span className='font-outlier text-base text-gold gold-glow'>
				{formatBrl.format(priceUsd * rate)}
			</span>
		)
	} else {
		priceLabel = (
			<span className='font-outlier text-base text-gold gold-glow'>
				{formatUsd.format(priceUsd)}
			</span>
		)
	}

	return (
		<article className='bg-panel rounded-card p-xs border border-rule flex flex-col gap-sm h-full card-hover'>
			<div className='relative w-full aspect-card rounded-md overflow-hidden'>
				{imageUrl && (
					// alt vazio: o nome da carta já está no texto logo abaixo, então a
					// arte é decorativa (evita o leitor de tela ler o nome duas vezes).
					<img
						src={imageUrl}
						alt=''
						className='rounded-md w-full h-full object-cover'
						loading={priority ? 'eager' : 'lazy'}
						fetchPriority={priority ? 'high' : 'auto'}
						decoding='async'
					/>
				)}
				{banStatus && (
					<span
						className={`absolute left-xs top-xs rounded-pill border bg-paper/85 px-xs py-2xs text-xs font-semibold ${BAN_BADGE_CLASSES[banStatus]}`}
					>
						{BAN_STATUS_LABELS[banStatus]}
					</span>
				)}
			</div>
			<div className='flex flex-col grow gap-sm'>
				{/* 2 linhas reservadas: o que diferencia cartas da mesma família
				    ("Infernoble Arms - Almace/Durendal") fica no fim do nome. */}
				<h2
					className='font-body text-md font-medium text-ink line-clamp-2 min-h-[2lh]'
					title={card.name}
				>
					{card.name}
				</h2>
				<p className='font-body text-sm text-text-foreground line-clamp-1'>
					{setName}
				</p>
			</div>

			<div className='mt-auto pt-3 border-t border-rule'>{priceLabel}</div>
		</article>
	)
}

export default CardItem
