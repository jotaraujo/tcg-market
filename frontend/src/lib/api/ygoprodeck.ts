import type { CardApiResponse } from '@/types/card'
import type { CardFilters } from '@/types/filters'
import type { YgoSet } from '@/types/set'
import { buildCardQuery } from '../buildCardQuery'

const BASE_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'
const SETS_URL = 'https://db.ygoprodeck.com/api/v7/cardsets.php'

// Lê o corpo sem consumir o da resposta original (clone) e confere a mensagem
// da API; um 400 por parâmetro inválido continua sendo erro.
const isNoCardFoundError = async (response: Response): Promise<boolean> => {
	try {
		const body: { error?: string } = await response.clone().json()
		return body.error?.startsWith('No card matching') ?? false
	} catch {
		return false
	}
}

// Uma chamada ao cardinfo.php. Sem carta para a combinação de filtros a API responde
// 400, não uma lista vazia: isso é "nenhum resultado" (estado vazio), não falha de rede.
const requestCards = async (query: string): Promise<CardApiResponse> => {
	// Se não tiver algum filtro, busca tudo. Se tiver, monta com "?" e os parâmetros
	const url = query ? `${BASE_URL}?${query}` : BASE_URL

	try {
		const response = await fetch(url)

		if (!response.ok) {
			if (response.status === 400 && (await isNoCardFoundError(response))) {
				return { data: [] }
			}

			throw new Error(
				`Erro ao buscar cartas: ${response.status} ${response.statusText}`,
			)
		}

		const data: CardApiResponse = await response.json()

		return data
	} catch (error) {
		console.error('Falha na requisição das cartas:', error)
		throw error instanceof Error
			? error
			: new Error('Erro desconhecido ao buscar cartas da API')
	}
}

export const fetchCards = (
	filters: CardFilters = {},
): Promise<CardApiResponse> =>
	requestCards(buildCardQuery({ num: 20, offset: 0, ...filters }))

// Tudo de uma vez, sem paginar: para listas pequenas e fechadas (a banlist tem ~250
// cartas), em que ordenar e filtrar em memória exige ter a lista inteira.
export const fetchAllCards = async (
	filters: Omit<CardFilters, 'num' | 'offset'>,
): Promise<CardApiResponse['data']> =>
	(await requestCards(buildCardQuery(filters))).data

// Ids por chamada. O teto de favoritos (200) vira no máximo 4 chamadas, bem abaixo do
// limite da API (20 req/s; estourar bloqueia por 1 hora).
const IDS_PER_REQUEST = 50

const chunk = <T>(items: T[], size: number): T[][] =>
	Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
		items.slice(i * size, i * size + size),
	)

// Cartas de uma lista de ids (a página de favoritos). Regras medidas na API real:
// - `id=a,b,c` aceita vários ids separados por vírgula;
// - id inexistente no meio é omitido (200 só com as que existem);
// - se NENHUM existe, a API responde 400 "No card matching…" (aqui vira lista vazia);
// - a ordem da resposta NÃO é a do pedido, então reordenamos pela dos ids;
// - lista vazia → zero lotes → nenhuma chamada.
export const fetchCardsByIds = async (
	ids: string[],
	signal?: AbortSignal,
): Promise<CardApiResponse['data']> => {
	const batches = await Promise.all(
		chunk(ids, IDS_PER_REQUEST).map(
			async (batch): Promise<CardApiResponse['data']> => {
				const response = await fetch(`${BASE_URL}?id=${batch.join(',')}`, {
					signal,
				})

				if (!response.ok) {
					if (response.status === 400 && (await isNoCardFoundError(response))) {
						return []
					}
					throw new Error(
						`Erro ao buscar cartas: ${response.status} ${response.statusText}`,
					)
				}

				const body: CardApiResponse = await response.json()
				return body.data
			},
		),
	)

	const byId = new Map(batches.flat().map((card) => [String(card.id), card]))
	return ids.flatMap((id) => byId.get(id) ?? [])
}

// Lista de coleções (sem paginação e sem quota): ~1.000 itens em uma chamada
export const fetchSets = async (): Promise<YgoSet[]> => {
	try {
		const response = await fetch(SETS_URL)

		if (!response.ok) {
			throw new Error(
				`Erro ao buscar coleções: ${response.status} ${response.statusText}`,
			)
		}

		return await response.json()
	} catch (error) {
		console.error('Falha na requisição das coleções:', error)
		throw error instanceof Error
			? error
			: new Error('Erro desconhecido ao buscar coleções da API')
	}
}
