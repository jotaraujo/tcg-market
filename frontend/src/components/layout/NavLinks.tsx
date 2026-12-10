import { Link } from '@tanstack/react-router'
import { NAV_ITEMS } from './navItems'

// Todos os links têm o MESMO padding e o MESMO peso: só cor, fundo e brilho mudam no link
// ativo. Antes só o ativo ganhava `px-3 py-2`, então os vizinhos andavam ~22px a cada troca de
// página (e o `transition-all` ainda animava essa largura). O roteador marca o ativo com
// `data-status="active"`. Abaixo de `xl` o padding é menor para sobrar espaço à busca do header.
const LINK_CLASS = [
	'flex items-center gap-xs rounded-pill px-xs py-xs text-sm xl:px-sm font-medium text-ink',
	'transition-[background-color,box-shadow] duration-(--dur-short) ease-(--ease-out)',
	'hover:bg-paper-3',
	'data-[status=active]:bg-primary data-[status=active]:text-primary-foreground data-[status=active]:shadow-glow-brand data-[status=active]:hover:bg-primary',
].join(' ')

const NavLinks = () => {
	return (
		<nav aria-label='Principal' className='flex items-center gap-2xs'>
			{NAV_ITEMS.map(({ label, href, icon: Icon }) => (
				<Link key={href} to={href} className={LINK_CLASS}>
					<Icon className='size-4' aria-hidden='true' />
					{label}
				</Link>
			))}
		</nav>
	)
}

export default NavLinks
