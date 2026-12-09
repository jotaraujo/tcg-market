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
