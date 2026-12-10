import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import Footer from '@/components/layout/Footer'
import Header from '@/components/layout/Header'
import type { RouterContext } from '@/lib/routeGuards'

export const Route = createRootRouteWithContext<RouterContext>()({
	component: RootLayout,
})

function RootLayout() {
	return (
		// dvh, não vh: no celular o 100vh é a altura com a barra do navegador RECOLHIDA, então com a
		// barra visível o fim da página (e agora o rodapé) ficava escondido atrás dela.
		<div className='flex h-dvh flex-col overflow-hidden'>
			<main className='flex-1 overflow-y-auto scrollbar-hide'>
				{/* min-h-full + flex-1 no meio: páginas curtas (login) empurram o rodapé para o fim da tela. */}
				<div className='flex min-h-full flex-col'>
					<Header />
					{/* flex-col: as páginas de formulário se centralizam na vertical com `my-auto`. */}
					<div className='flex flex-1 flex-col'>
						<Outlet />
					</div>
					<Footer />
				</div>
			</main>

			{process.env.NODE_ENV === 'development' && <TanStackRouterDevtools />}
		</div>
	)
}
