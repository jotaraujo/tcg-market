import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SetHeader from '@/components/sets/SetHeader'
import { setsFixture } from '@/test/mocks/fixtures/sets'

const set = setsFixture.find((s) => s.set_name === 'Legendary Collection')!

describe('SetHeader', () => {
	it('should show name, card count and year', () => {
		render(<SetHeader set={set} onClear={vi.fn()} />)

		expect(
			screen.getByRole('heading', { name: 'Legendary Collection' }),
		).toBeInTheDocument()
		expect(screen.getByText(/45 cartas/)).toBeInTheDocument()
		expect(screen.getByText(/2013/)).toBeInTheDocument()
	})

	it('should call onClear from "Trocar coleção"', async () => {
		const onClear = vi.fn()
		render(<SetHeader set={set} onClear={onClear} />)

		await userEvent.click(
			screen.getByRole('button', { name: 'Trocar coleção' }),
		)

		expect(onClear).toHaveBeenCalledTimes(1)
	})

	describe('filtros e ordenação na linha do cabeçalho', () => {
		const follows = (before: HTMLElement, after: HTMLElement) =>
			Boolean(
				before.compareDocumentPosition(after) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			)

		const setup = () => {
			render(
				<SetHeader
					set={set}
					onClear={vi.fn()}
					filters={<button type='button'>Filtro X</button>}
					sort={<button type='button'>Ordem X</button>}
				/>,
			)
			return {
				title: screen.getByRole('heading', { name: 'Legendary Collection' }),
				filter: screen.getByRole('button', { name: 'Filtro X' }),
				sort: screen.getByRole('button', { name: 'Ordem X' }),
				change: screen.getByRole('button', { name: 'Trocar coleção' }),
			}
		}

		it('should put the filters right after the name and the sort just before "Trocar coleção"', () => {
			const { title, filter, sort, change } = setup()

			expect(follows(title, filter)).toBe(true)
			expect(follows(filter, sort)).toBe(true)
			expect(follows(sort, change)).toBe(true)
		})

		// Celular: os filtros ocupam uma linha própria que rola na horizontal (com fade na ponta);
		// ordenar e "Trocar coleção" vão para a linha de baixo, com alvo de toque de 44px.
		it('should give the filters their own scrolling row on mobile and wrap them from md up', () => {
			const { filter } = setup()

			const group = filter.closest('[role=group]')
			expect(group).toHaveClass(
				'basis-full',
				'overflow-x-auto',
				'scroll-fade-x',
				'pr-lg',
			)
			expect(group).toHaveClass(
				'md:basis-auto',
				'md:flex-wrap',
				'md:overflow-visible',
			)
		})

		it('should make "Trocar coleção" a 44px touch target on mobile and 40px from md up', () => {
			const { change } = setup()

			expect(change).toHaveClass('h-11', 'md:h-10')
		})

		it('should keep everything in the same header row', () => {
			const { title, filter, sort, change } = setup()
			const header = title.closest('header')

			expect(header).toContainElement(filter)
			expect(header).toContainElement(sort)
			expect(header).toContainElement(change)
		})

		it('should name the group of filters', () => {
			setup()

			expect(
				within(screen.getByRole('group', { name: 'Filtros' })).getByRole(
					'button',
					{ name: 'Filtro X' },
				),
			).toBeInTheDocument()
		})

		it('should still render with no filters and no sort', () => {
			render(<SetHeader set={set} onClear={vi.fn()} />)

			expect(screen.queryByRole('group')).not.toBeInTheDocument()
			expect(
				screen.getByRole('button', { name: 'Trocar coleção' }),
			).toBeInTheDocument()
		})
	})
})
