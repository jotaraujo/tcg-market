import CardTile from '@/components/cards/CardTile'
import type { CardApiResponse } from '@/types/card'

// Celular: uma fileira que rola na horizontal, com as cartas lado a lado até a última favoritada
// (`snap-x` para parar sempre numa carta inteira; o fade da ponta direita avisa que há mais).
// Desde `lg`: grade de 4 colunas dentro da área que rola na vertical.
export const FAVORITES_LIST_CLASSES =
	'flex gap-md overflow-x-auto snap-x snap-mandatory scroll-fade-x-lg scrollbar-hide -m-1 p-1 pr-lg lg:m-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:p-0 lg:snap-none'

// Largura fixa só na fileira do celular; na grade a coluna manda.
export const FAVORITES_TILE_CLASSES =
	'w-44 shrink-0 snap-start sm:w-52 lg:w-auto'

// Só as 3 primeiras carregam a imagem na hora; as outras ficam fora da vista (e o navegador
// adia a imagem das que estão fora da área rolável).
const PRIORITY_COUNT = 3

interface ProfileFavoritesListProps {
	cards: CardApiResponse['data']
	rate?: number
}

// Todas as favoritas. Desde `lg` o perfil cabe na tela (sem rolagem da página) e SÓ esta área
// rola: `h-0 grow` faz a altura dela ser o que sobra da coluna, sem empurrar o rodapé; o
// `min-h-[27rem]` garante a altura de uma carta inteira (arte + nome + coleção + preço), mesmo em
// telas baixas, onde a página passa a rolar um pouco em vez de cortar a carta. A barra de rolagem
// fica escondida (a roda do mouse e o toque continuam rolando).
const ProfileFavoritesList = ({ cards, rate }: ProfileFavoritesListProps) => (
	<section
		aria-labelledby='favorites-heading'
		className='flex flex-col gap-md lg:min-h-0 lg:grow'
	>
		<h2 id='favorites-heading' className='text-lg font-semibold text-ink'>
			Favoritos
		</h2>

		<div className='scrollbar-hide lg:-m-1 lg:h-0 lg:min-h-[25rem] lg:grow lg:overflow-y-auto lg:p-1'>
			<ul className={FAVORITES_LIST_CLASSES}>
				{cards.map((card, index) => (
					<CardTile
						key={card.id}
						card={card}
						rate={rate}
						priority={index < PRIORITY_COUNT}
						className={FAVORITES_TILE_CLASSES}
					/>
				))}
			</ul>
		</div>
	</section>
)

export default ProfileFavoritesList
