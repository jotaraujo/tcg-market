import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterProvider,
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import NavLinks from '@/components/layout/NavLinks'
import { NAV_ITEMS } from '@/components/layout/navItems'

// Um roteador de verdade com as 5 rotas da nav: é ele quem marca o link ativo.
const renderNav = async (path: string) => {
	const root = createRootRoute({ component: NavLinks })
	const children = NAV_ITEMS.map(({ href }) =>
		createRoute({
			getParentRoute: () => root,
			path: href,
			component: () => null,
		}),
	)
	const router = createRouter({
		routeTree: root.addChildren(children),
		history: createMemoryHistory({ initialEntries: [path] }),
	})
	render(<RouterProvider router={router} />)
	return screen.findByRole('navigation', { name: 'Principal' })
}

describe('NavLinks', () => {
	it('should list every destination of the shared nav', async () => {
		await renderNav('/sets')

		expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
			NAV_ITEMS.map(({ label }) => label),
		)
	})

	it('should mark only the current page as active', async () => {
		await renderNav('/banlist')

		const active = screen
			.getAllByRole('link')
			.filter((link) => link.getAttribute('data-status') === 'active')
		expect(active.map((link) => link.textContent)).toEqual(['Banlist'])
	})

	// Se o ativo tivesse padding próprio, os vizinhos andariam a cada troca de página (22px).
	it('should give every link the same box, so changing page moves nothing', async () => {
		await renderNav('/marketplace')

		for (const link of screen.getAllByRole('link')) {
			expect(link).toHaveClass(
				'px-xs',
				'xl:px-sm',
				'py-xs',
				'rounded-pill',
				'font-medium',
			)
		}
	})

	it('should animate only color-like properties, never the layout', async () => {
		await renderNav('/marketplace')

		for (const link of screen.getAllByRole('link')) {
			expect(link.className).not.toContain('transition-all')
			expect(link).toHaveClass(
				'transition-[background-color,box-shadow]',
				'duration-(--dur-short)',
			)
		}
	})
})
