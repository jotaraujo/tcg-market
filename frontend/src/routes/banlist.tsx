import { createFileRoute } from '@tanstack/react-router'
import {
	type BanFormat,
	DEFAULT_BAN_FORMAT,
	parseBanFormat,
} from '@/lib/banlist'
import BanlistPage from '@/pages/BanlistPage'

export const Route = createFileRoute('/banlist')({
	// O formato fica na URL: recarregar, voltar e compartilhar mantêm. Valor inválido
	// vira TCG em vez de erro (a URL é editável por qualquer pessoa).
	validateSearch: (
		search: Record<string, unknown>,
	): { format?: BanFormat } => ({
		format:
			search.format === undefined ? undefined : parseBanFormat(search.format),
	}),
	component: BanlistRoute,
})

function BanlistRoute() {
	const { format = DEFAULT_BAN_FORMAT } = Route.useSearch()
	const navigate = Route.useNavigate()

	return (
		<BanlistPage
			format={format}
			// `replace`: alternar TCG/OCG não deve empilhar entradas no histórico
			onChangeFormat={(next) =>
				navigate({ search: { format: next }, replace: true })
			}
		/>
	)
}
