import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { resetAuth } from '@/lib/auth'
import { useAuthStore } from '@/stores/useAuthStore'
import { server } from '@/test/mocks/server'
import { resetSupabaseMock, supabaseMock } from '@/test/mocks/supabase'
import { renderApp } from '@/test/renderApp'

vi.mock('@/lib/supabase', async () => {
	const { supabaseModule } = await import('@/test/mocks/supabase')
	return supabaseModule
})

// O jsdom não tem IntersectionObserver e a paginação não é o foco aqui.
vi.mock('@/hooks/useIntersectionObserver', () => ({
	useIntersectionObserver: vi.fn(() => vi.fn()),
}))

const SLOW = { timeout: 5000 }

const searchOf = (router: ReturnType<typeof renderApp>['router']) =>
	router.state.location.search as { format?: string }

const bansOf = () => {
	const banlists: (string | null)[] = []
	server.use(
		http.get('https://db.ygoprodeck.com/api/v7/cardinfo.php', ({ request }) => {
			banlists.push(new URL(request.url).searchParams.get('banlist'))
			return HttpResponse.json({ data: [] })
		}),
	)
	return banlists
}

beforeEach(() => {
	resetSupabaseMock()
	resetAuth()
	useAuthStore.setState(useAuthStore.getInitialState(), true)
	supabaseMock.auth.getSession.mockResolvedValue({
		data: { session: null },
		error: null,
	})
})

describe('/banlist route', () => {
	it('should be public: a logged out visitor can open it', async () => {
		const { router } = renderApp('/banlist')

		expect(
			await screen.findByRole('heading', { name: 'Banlist' }, SLOW),
		).toBeInTheDocument()
		expect(router.state.location.pathname).toBe('/banlist')
	})

	it('should default to TCG when the URL has no format', async () => {
		const banlists = bansOf()
		renderApp('/banlist')

		expect(
			await screen.findByRole('button', { name: 'TCG' }, SLOW),
		).toHaveAttribute('aria-pressed', 'true')
		await waitFor(() => expect(banlists).toContain('tcg'))
	})

	it('should read the format from the URL', async () => {
		const banlists = bansOf()
		renderApp('/banlist?format=ocg')

		expect(
			await screen.findByRole('button', { name: 'OCG' }, SLOW),
		).toHaveAttribute('aria-pressed', 'true')
		await waitFor(() => expect(banlists).toContain('ocg'))
		expect(banlists).not.toContain('tcg')
	})

	it('should fall back to TCG when the format in the URL is invalid', async () => {
		renderApp('/banlist?format=banana')

		expect(
			await screen.findByRole('button', { name: 'TCG' }, SLOW),
		).toHaveAttribute('aria-pressed', 'true')
	})

	it('should put the chosen format in the URL', async () => {
		const user = userEvent.setup()
		const { router } = renderApp('/banlist')
		await screen.findByRole('button', { name: 'OCG' }, SLOW)

		await user.click(screen.getByRole('button', { name: 'OCG' }))

		await waitFor(() => expect(searchOf(router).format).toBe('ocg'))
		expect(screen.getByRole('button', { name: 'OCG' })).toHaveAttribute(
			'aria-pressed',
			'true',
		)
	})

	it('should have a Banlist link in the header that leads to the page', async () => {
		const user = userEvent.setup()
		const { router } = renderApp('/marketplace')

		const [link] = await screen.findAllByRole('link', { name: 'Banlist' }, SLOW)
		await user.click(link)

		await waitFor(() => expect(router.state.location.pathname).toBe('/banlist'))
	})
})
