import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// Larguras da coluna de conteúdo. `wide` é a de TODAS as páginas de conteúdo (listas, perfil,
// favoritos, detalhe): o título e a grade começam no mesmo x ao trocar de aba. `narrow` é a
// das páginas de formulário; `medium` é a do cadastro, que tem campos lado a lado.
//
// Só a largura e o respiro lateral são daqui. O vertical (`py-*`) fica com cada página: o
// `tailwind-merge` não reconhece os tokens próprios (`py-lg`, `py-xl`) como conflitantes, então
// um default aqui não poderia ser sobrescrito de forma confiável.
const WIDTHS = {
	wide: 'max-w-288',
	medium: 'max-w-144',
	narrow: 'max-w-104',
} as const

interface PageContainerProps extends ComponentProps<'section'> {
	width?: keyof typeof WIDTHS
}

const PageContainer = ({
	width = 'wide',
	className,
	...props
}: PageContainerProps) => (
	<section
		className={cn('mx-auto w-full px-md sm:px-lg', WIDTHS[width], className)}
		{...props}
	/>
)

export default PageContainer
