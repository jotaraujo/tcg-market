import { formatBrl, formatUsd } from '@/lib/currency'
import type { FavoritesValue } from '@/lib/portfolio'

interface ProfileValueProps {
	value: FavoritesValue
	/** Câmbio USD -> BRL. Sem ele, o valor aparece em dólar (como no grid de cartas). */
	rate?: number
}

const ProfileValue = ({ value, rate }: ProfileValueProps) => {
	const { totalUsd, pricedCount, unpricedCount } = value
	const cardCount = pricedCount + unpricedCount
	const hasPrice = pricedCount > 0

	// Real em destaque quando há câmbio, igual aos cartões logo abaixo.
	const figure =
		rate !== undefined
			? formatBrl.format(totalUsd * rate)
			: formatUsd.format(totalUsd)

	const details = [
		hasPrice && rate !== undefined ? formatUsd.format(totalUsd) : null,
		`${cardCount} ${cardCount === 1 ? 'carta' : 'cartas'}`,
		hasPrice
			? unpricedCount > 0
				? `${unpricedCount} sem preço`
				: null
			: 'nenhuma com preço',
	]
		.filter(Boolean)
		.join(' · ')

	return (
		<section
			aria-label='Valor dos favoritos'
			// Desde `lg` o bloco é compacto (número menor, detalhes ao lado) para a lista de
			// favoritas ter altura: o perfil cabe na tela sem rolar a página.
			className='flex flex-col gap-xs rounded-card border border-rule bg-panel p-lg lg:grid lg:grid-cols-[1fr_auto] lg:items-end lg:gap-x-lg lg:gap-y-2xs lg:p-md'
		>
			<p className='text-base text-ink-2 lg:col-span-2'>
				Valor estimado dos seus favoritos
			</p>
			{hasPrice ? (
				// Dourado só no preço (DESIGN.md); sem preço nenhum, nada de "zero" dourado.
				<p className='gold-glow-lg font-outlier text-display tabular-nums text-gold lg:text-[2.75rem] lg:leading-none'>
					{figure}
				</p>
			) : (
				<p className='text-xl font-semibold text-ink-2'>Sem preço de mercado</p>
			)}
			<p className='text-sm text-ink-2 lg:text-right'>{details}</p>
		</section>
	)
}

export default ProfileValue
