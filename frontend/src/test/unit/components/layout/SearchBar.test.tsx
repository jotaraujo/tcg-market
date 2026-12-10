import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useSearchTermStore } from '#/stores/useSearchTermStore'
import SearchBar from '@/components/layout/SearchBar'
import { useSearchHistoryStore } from '@/stores/useSearchHistoryStore'
import { server } from '@/test/mocks/server'
import { renderWithClient } from '@/test/utils'

// O SearchBar navega para a carta escolhida; sem RouterProvider no teste,
// só o `navigate` interessa.
const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({
	useNavigate: () => navigate,
}))

const CARDINFO_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'

describe('SearchBar', () => {
	beforeEach(() => {
		useSearchTermStore.setState({ term: '' })
		// O histórico é um store único do módulo: sem zerar, o Enter de um teste vazaria no próximo.
		useSearchHistoryStore.setState({ terms: [] })
		navigate.mockClear()
	})

	// ---------------------------------------------------
	// DEBOUNCE DO FILTRO (relógio falso)
	// ---------------------------------------------------
	describe('filtro do grid', () => {
		beforeEach(() => {
			vi.useFakeTimers()
		})

		afterEach(() => {
			vi.useRealTimers()
		})

		it('updates the search store with debounce of 300ms', () => {
			renderWithClient(<SearchBar />)

			const input = screen.getByPlaceholderText(/Buscar cartas/i)
			fireEvent.change(input, { target: { value: 'Blue-Eyes' } })

			// Antes do debounce (300ms) o store ainda deve estar vazio.
			expect(useSearchTermStore.getState().term).toBe('')

			act(() => {
				vi.advanceTimersByTime(300)
			})

			expect(useSearchTermStore.getState().term).toBe('Blue-Eyes')
		})
	})

	// ---------------------------------------------------
	// AUTOCOMPLETE (relógio real: o debounce e o MSW são assíncronos de verdade)
	// ---------------------------------------------------
	describe('sugestões', () => {
		// Digita e espera a lista aparecer (debounce de 300ms + a busca)
		const typeAndWaitForList = async (
			user: ReturnType<typeof userEvent.setup>,
			text = 'carta de',
		) => {
			await user.type(screen.getByRole('combobox'), text)
			return screen.findAllByRole('option')
		}

		it('should expose the input as a combobox that starts collapsed', () => {
			renderWithClient(<SearchBar />)

			const input = screen.getByRole('combobox', { name: 'Buscar cartas' })
			expect(input).toHaveAttribute('aria-expanded', 'false')
			expect(input).toHaveAttribute('aria-autocomplete', 'list')
			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should list the matching cards after typing', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			const options = await typeAndWaitForList(user)

			expect(options).toHaveLength(8)
			expect(options[0]).toHaveTextContent('Carta de Teste 1')
			expect(screen.getByRole('combobox')).toHaveAttribute(
				'aria-expanded',
				'true',
			)
			expect(
				screen.getByRole('listbox', { name: 'Sugestões de cartas' }),
			).toBeInTheDocument()
		})

		it('should not suggest anything with a single character', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.type(screen.getByRole('combobox'), 'c')
			await new Promise((resolve) => setTimeout(resolve, 450))

			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should not show the list when no card matches', async () => {
			server.use(
				http.get(CARDINFO_URL, () =>
					HttpResponse.json(
						{ error: 'No card matching your query was found in the database.' },
						{ status: 400 },
					),
				),
			)
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.type(screen.getByRole('combobox'), 'zzzz')
			await new Promise((resolve) => setTimeout(resolve, 600))

			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should go to the card when a suggestion is clicked', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			const [first] = await typeAndWaitForList(user)
			await user.click(first)

			expect(navigate).toHaveBeenCalledWith({
				to: '/card/$id',
				params: { id: '1' },
			})
			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should move through the suggestions with the arrow keys', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			const options = await typeAndWaitForList(user)
			const input = screen.getByRole('combobox')

			await user.keyboard('{ArrowDown}')
			expect(options[0]).toHaveAttribute('aria-selected', 'true')
			expect(input).toHaveAttribute('aria-activedescendant', options[0].id)

			await user.keyboard('{ArrowDown}')
			expect(options[1]).toHaveAttribute('aria-selected', 'true')
			expect(options[0]).toHaveAttribute('aria-selected', 'false')

			await user.keyboard('{ArrowUp}{ArrowUp}')
			// de volta ao topo e dando a volta para o último
			expect(options[7]).toHaveAttribute('aria-selected', 'true')
			// o foco nunca sai do campo
			expect(input).toHaveFocus()
		})

		it('should go to the highlighted card with Enter', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await typeAndWaitForList(user)

			await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')

			expect(navigate).toHaveBeenCalledWith({
				to: '/card/$id',
				params: { id: '2' },
			})
		})

		it('should apply the search right away with Enter when nothing is highlighted', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await typeAndWaitForList(user, 'carta')

			await user.keyboard('{Enter}')

			expect(navigate).not.toHaveBeenCalled()
			expect(useSearchTermStore.getState().term).toBe('carta')
			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should close the list with Escape without letting the event bubble up', async () => {
			const user = userEvent.setup()
			const onParentKeyDown = vi.fn()
			renderWithClient(
				<div onKeyDown={onParentKeyDown}>
					<SearchBar />
				</div>,
			)
			await typeAndWaitForList(user)
			onParentKeyDown.mockClear()

			await user.keyboard('{Escape}')

			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
			expect(onParentKeyDown).not.toHaveBeenCalled()
		})

		it('should let Escape bubble up when the list is closed', async () => {
			const user = userEvent.setup()
			const onParentKeyDown = vi.fn()
			renderWithClient(
				<div onKeyDown={onParentKeyDown}>
					<SearchBar />
				</div>,
			)
			await user.click(screen.getByRole('combobox'))

			await user.keyboard('{Escape}')

			expect(onParentKeyDown).toHaveBeenCalled()
		})

		it('should close the list when the input loses focus', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await typeAndWaitForList(user)

			await user.tab()

			await waitFor(() =>
				expect(screen.queryByRole('listbox')).not.toBeInTheDocument(),
			)
		})

		it('should hide the list again when the text goes back under 2 characters', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await typeAndWaitForList(user)

			await user.clear(screen.getByRole('combobox'))
			await user.type(screen.getByRole('combobox'), 'c')

			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should highlight the part of the name that matches', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			const [first] = await typeAndWaitForList(user)

			expect(first.querySelector('strong')).toHaveTextContent(/^carta de$/i)
		})
	})

	// ---------------------------------------------------
	// HISTÓRICO DE BUSCAS (campo vazio)
	// ---------------------------------------------------
	describe('histórico de buscas', () => {
		const seed = (...terms: string[]) =>
			useSearchHistoryStore.setState({ terms })
		const terms = () => useSearchHistoryStore.getState().terms
		const popup = () => document.querySelector('ul[role="listbox"]')
		const input = () => screen.getByRole('combobox')

		it('should open the recent searches when the empty field is clicked', async () => {
			seed('Exodia', 'Blue-Eyes')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.click(input())

			const list = screen.getByRole('listbox', { name: 'Buscas recentes' })
			expect(within(list).getAllByRole('option')).toHaveLength(3)
			expect(
				within(list).getByRole('option', { name: /Exodia/ }),
			).toBeInTheDocument()
			expect(
				within(list).getByRole('option', { name: 'Limpar histórico' }),
			).toBeInTheDocument()
			expect(input()).toHaveAttribute('aria-expanded', 'true')
		})

		it('should open nothing when there is no history', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.click(input())

			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
			expect(input()).toHaveAttribute('aria-expanded', 'false')
		})

		it('should not show the history once there is text in the field', async () => {
			seed('Exodia')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.type(input(), 'c')

			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should search the term that was picked, move it to the top and close the list', async () => {
			seed('Blue-Eyes', 'Exodia')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.click(input())

			await user.click(screen.getByRole('option', { name: /Exodia/ }))

			expect(useSearchTermStore.getState().term).toBe('Exodia')
			expect(input()).toHaveValue('Exodia')
			expect(terms()).toEqual(['Exodia', 'Blue-Eyes'])
			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should remove only that term with the X, keeping the list open and the focus on the field', async () => {
			seed('Blue-Eyes', 'Exodia')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.click(input())

			await user.click(
				screen.getByRole('button', { name: 'Remover Exodia do histórico' }),
			)

			expect(terms()).toEqual(['Blue-Eyes'])
			expect(screen.getByRole('listbox')).toBeInTheDocument()
			expect(input()).toHaveFocus()
			// o clique no X não pode também buscar o termo
			expect(useSearchTermStore.getState().term).toBe('')
			expect(input()).toHaveValue('')
		})

		it('should clear everything with "Limpar histórico" and close the list', async () => {
			seed('Blue-Eyes', 'Exodia')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.click(input())

			await user.click(screen.getByRole('option', { name: 'Limpar histórico' }))

			expect(terms()).toEqual([])
			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		})

		it('should save what was confirmed with Enter, trimmed', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.type(input(), '  Dark   Magician {Enter}')

			expect(terms()).toEqual(['Dark Magician'])
		})

		it('should not save a one-character search', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.type(input(), 'a{Enter}')

			expect(terms()).toEqual([])
		})

		it('should not save what was only typed, without confirming', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.type(input(), 'Dark Magician')
			await new Promise((resolve) => setTimeout(resolve, 450))

			expect(terms()).toEqual([])
		})

		it('should save the name of the card opened from the suggestions', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta de')

			await user.click((await screen.findAllByRole('option'))[0])

			expect(terms()).toEqual(['Carta de Teste 1'])
		})

		it('should pick a term with the arrow keys and Enter', async () => {
			seed('Blue-Eyes', 'Exodia')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.click(input())

			await user.keyboard('{ArrowDown}{ArrowDown}')
			const second = screen.getByRole('option', { name: /Exodia/ })
			expect(second).toHaveAttribute('aria-selected', 'true')
			expect(input()).toHaveAttribute('aria-activedescendant', second.id)

			await user.keyboard('{Enter}')

			expect(useSearchTermStore.getState().term).toBe('Exodia')
			expect(terms()).toEqual(['Exodia', 'Blue-Eyes'])
		})

		it('should remove the highlighted term with Delete and keep the next one marked', async () => {
			seed('Blue-Eyes', 'Exodia', 'Dark Magician')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.click(input())

			await user.keyboard('{ArrowDown}{ArrowDown}{Delete}')

			expect(terms()).toEqual(['Blue-Eyes', 'Dark Magician'])
			expect(
				screen.getByRole('option', { name: /Dark Magician/ }),
			).toHaveAttribute('aria-selected', 'true')
		})

		it('should not remove anything with Delete when nothing is highlighted or "Limpar" is', async () => {
			seed('Blue-Eyes')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.click(input())

			// fireEvent.keyDown devolve `false` quando alguém chamou preventDefault: aqui o Delete
			// tem de passar intacto (segue editando o texto), sem ser consumido pela lista.
			expect(fireEvent.keyDown(input(), { key: 'Delete' })).toBe(true)
			expect(terms()).toEqual(['Blue-Eyes'])

			// ArrowUp sem nada marcado vai para a última opção: "Limpar histórico"
			await user.keyboard('{ArrowUp}')
			expect(fireEvent.keyDown(input(), { key: 'Delete' })).toBe(true)
			expect(terms()).toEqual(['Blue-Eyes'])
			expect(
				screen.getByRole('option', { name: 'Limpar histórico' }),
			).toHaveAttribute('aria-selected', 'true')

			await user.keyboard('{Enter}')
			expect(terms()).toEqual([])
		})

		it('should reopen the list when the field is clicked again after Escape', async () => {
			seed('Exodia')
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.click(input())
			await user.keyboard('{Escape}')
			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

			await user.click(input())

			expect(screen.getByRole('listbox')).toBeInTheDocument()
		})

		describe('animação de entrada e saída', () => {
			it('should enter marked as open', async () => {
				seed('Exodia')
				const user = userEvent.setup()
				renderWithClient(<SearchBar />)

				await user.click(input())

				expect(popup()).toHaveAttribute('data-state', 'open')
				expect(popup()).toHaveClass('menu-pop')
			})

			it('should keep the list on screen as "closed" while it animates out, already out of reach, then remove it', async () => {
				seed('Exodia')
				const user = userEvent.setup()
				renderWithClient(<SearchBar />)
				await user.click(input())

				await user.keyboard('{Escape}')

				// no 1º instante: ainda no DOM (para animar), mas fora da árvore de acessibilidade
				expect(popup()).toHaveAttribute('data-state', 'closed')
				expect(popup()).toHaveAttribute('aria-hidden', 'true')
				expect(popup()).toHaveAttribute('inert')
				expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
				expect(input()).toHaveAttribute('aria-expanded', 'false')

				await waitFor(() => expect(popup()).toBeNull())
			})

			it('should keep showing the old terms while it animates out after "Limpar histórico"', async () => {
				seed('Exodia')
				const user = userEvent.setup()
				renderWithClient(<SearchBar />)
				await user.click(input())

				await user.click(
					screen.getByRole('option', { name: 'Limpar histórico' }),
				)

				// o histórico já está vazio, mas a lista não pode piscar vazia na saída
				expect(terms()).toEqual([])
				expect(popup()).toHaveTextContent('Exodia')
				await waitFor(() => expect(popup()).toBeNull())
			})

			it('should come back open when reopened in the middle of the exit', async () => {
				seed('Exodia')
				const user = userEvent.setup()
				renderWithClient(<SearchBar />)
				await user.click(input())
				await user.keyboard('{Escape}')

				await user.click(input())

				expect(popup()).toHaveAttribute('data-state', 'open')
				expect(popup()).not.toHaveAttribute('inert')
				// passou o tempo da saída e a lista continua lá
				await new Promise((resolve) => setTimeout(resolve, 300))
				expect(screen.getByRole('listbox')).toBeInTheDocument()
			})
		})
	})

	// ---------------------------------------------------
	// BOTÃO DE LIMPAR O CAMPO
	// ---------------------------------------------------
	describe('botão de limpar', () => {
		const input = () => screen.getByRole('combobox')
		const clearButton = () =>
			screen.queryByRole('button', { name: 'Limpar busca' })

		it('should not show the button while the field is empty', () => {
			renderWithClient(<SearchBar />)

			expect(clearButton()).not.toBeInTheDocument()
		})

		it('should show the button as soon as there is text, and hide it when the text is gone', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)

			await user.type(input(), 'a')
			expect(clearButton()).toBeInTheDocument()

			await user.clear(input())
			expect(clearButton()).not.toBeInTheDocument()
		})

		it('should empty the field and the grid filter right away, without waiting for the debounce', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta de')
			await waitFor(() =>
				expect(useSearchTermStore.getState().term).toBe('carta de'),
			)

			await user.click(clearButton() as HTMLElement)

			expect(input()).toHaveValue('')
			expect(useSearchTermStore.getState().term).toBe('')
			expect(clearButton()).not.toBeInTheDocument()
		})

		it('should keep the focus on the field, ready for the next search', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta')

			await user.click(clearButton() as HTMLElement)

			expect(input()).toHaveFocus()
		})

		it('should give the focus back to the field even when it had lost it', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta')
			await user.click(document.body)
			expect(input()).not.toHaveFocus()

			await user.click(clearButton() as HTMLElement)

			expect(input()).toHaveFocus()
			expect(input()).toHaveValue('')
		})

		it('should close the suggestions of what was cleared', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta de')
			await screen.findAllByRole('option')

			await user.click(clearButton() as HTMLElement)

			await waitFor(() =>
				expect(screen.queryByRole('listbox')).not.toBeInTheDocument(),
			)
		})

		it('should open the recent searches after clearing, when there is a history', async () => {
			useSearchHistoryStore.setState({ terms: ['Exodia'] })
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta')

			await user.click(clearButton() as HTMLElement)

			expect(
				screen.getByRole('listbox', { name: 'Buscas recentes' }),
			).toBeInTheDocument()
		})

		it('should open the recent searches after clearing even if Escape had closed the list before', async () => {
			// O campo continua focado depois do Esc: o `onFocus` não dispara de novo ao limpar,
			// então quem reabre a lista é o próprio botão.
			useSearchHistoryStore.setState({ terms: ['Exodia'] })
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta de')
			await screen.findAllByRole('option')
			await user.keyboard('{Escape}')
			expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

			await user.click(clearButton() as HTMLElement)

			expect(
				screen.getByRole('listbox', { name: 'Buscas recentes' }),
			).toBeInTheDocument()
		})

		it('should not take the focus from the field on mousedown (that would close the list)', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta')

			// fireEvent devolve `false` quando alguém chamou preventDefault
			expect(fireEvent.mouseDown(clearButton() as HTMLElement)).toBe(false)
		})

		it('should not put the cleared text in the history', async () => {
			const user = userEvent.setup()
			renderWithClient(<SearchBar />)
			await user.type(input(), 'carta')

			await user.click(clearButton() as HTMLElement)

			expect(useSearchHistoryStore.getState().terms).toEqual([])
			expect(navigate).not.toHaveBeenCalled()
		})

		it('should still hand the input to the ref the parent passed (the Header focuses it)', () => {
			const ref = { current: null as HTMLInputElement | null }
			renderWithClient(<SearchBar ref={ref} />)

			expect(ref.current).toBe(input())
		})
	})
})
