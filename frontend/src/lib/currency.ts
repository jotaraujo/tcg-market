// Mesmos formatos em todo o app: dólar no padrão da fonte dos preços, real no padrão local.
export const formatUsd = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
})

export const formatBrl = new Intl.NumberFormat('pt-BR', {
	style: 'currency',
	currency: 'BRL',
})
