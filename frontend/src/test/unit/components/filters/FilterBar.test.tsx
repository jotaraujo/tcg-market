import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import FilterBar, {
	FilterPills,
	SortPill,
} from '@/components/filters/FilterBar'
import { chooseOption } from '@/test/utils'
import type { SelectableFilters } from '@/types/filters'

const setup = (filters: SelectableFilters = {}) => {
	const user = userEvent.setup()
	const onChange = vi.fn()
	render(<FilterBar filters={filters} onChange={onChange} />)
	return { user, onChange }
}

describe('FilterBar', () => {
	// Celular: uma linha que rola na horizontal, com a ponta direita esmaecida (`scroll-fade-x`) e
	// folga à direita para o último item (a ordenação) ficar fora do fade no fim da rolagem.
	// Desde `md`: volta a quebrar linha, sem rolagem nem fade.
	it('should be a horizontally scrolling row on mobile that wraps from md up', () => {
		setup()

		const row = screen.getByRole('group', { name: 'Filtros e ordenação' })
		expect(row).toHaveClass('overflow-x-auto', 'scroll-fade-x', 'pr-lg')
		expect(row).toHaveClass('md:flex-wrap', 'md:overflow-visible', 'md:pr-1')
	})

	it('should render a labelled select for each filter', () => {
		setup()

		for (const name of ['Tipo', 'Atributo', 'Raça', 'Nível', 'Ordenar por']) {
			expect(screen.getByRole('combobox', { name })).toBeInTheDocument()
		}
	})

	it('should show only the filter name when nothing is chosen', () => {
		setup()

		expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent(
			/^Tipo$/,
		)
		expect(
			screen.getByRole('combobox', { name: 'Atributo' }),
		).toHaveTextContent(/^Atributo$/)
	})

	it('should reflect the current filters in the pills', () => {
		setup({ type: 'Effect Monster', attribute: 'WATER', level: 4, sort: 'atk' })

		expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent(
			'Tipo: Effect Monster',
		)
		expect(
			screen.getByRole('combobox', { name: 'Atributo' }),
		).toHaveTextContent('Atributo: WATER')
		expect(screen.getByRole('combobox', { name: 'Nível' })).toHaveTextContent(
			'Nível: 4',
		)
		expect(
			screen.getByRole('combobox', { name: 'Ordenar por' }),
		).toHaveTextContent('Ordenar: ATK')
	})

	it('should call onChange with the new filter when an option is chosen', async () => {
		const { user, onChange } = setup({ sort: 'atk' })

		await chooseOption(user, 'Atributo', 'WATER')

		expect(onChange).toHaveBeenCalledWith({ attribute: 'WATER', sort: 'atk' })
	})

	it('should send the level as a number', async () => {
		const { user, onChange } = setup()

		await chooseOption(user, 'Nível', '4')

		expect(onChange).toHaveBeenCalledWith({ level: 4 })
	})

	it('should remove the filter when "Todos" is chosen again', async () => {
		const { user, onChange } = setup({ attribute: 'WATER', level: 4 })

		await chooseOption(user, 'Atributo', 'Todos os atributos')

		expect(onChange).toHaveBeenCalledWith({ level: 4 })
	})

	describe('lista de opções', () => {
		it('should mark the current value as selected', async () => {
			const { user } = setup({ attribute: 'WATER' })

			await user.click(screen.getByRole('combobox', { name: 'Atributo' }))

			expect(
				await screen.findByRole('option', { name: 'WATER' }),
			).toHaveAttribute('aria-selected', 'true')
			expect(
				screen.getByRole('option', { name: 'Todos os atributos' }),
			).toHaveAttribute('aria-selected', 'false')
		})

		it('should group the types by Main Deck, Extra Deck and Outros', async () => {
			const { user } = setup()

			await user.click(screen.getByRole('combobox', { name: 'Tipo' }))

			const list = await screen.findByRole('listbox')
			for (const group of ['Main Deck', 'Extra Deck', 'Outros']) {
				expect(within(list).getByText(group)).toBeInTheDocument()
			}
		})

		it('should select the option with the keyboard', async () => {
			const { user, onChange } = setup()

			screen.getByRole('combobox', { name: 'Atributo' }).focus()
			await user.keyboard('{Enter}')
			await user.keyboard('{ArrowDown}{Enter}')

			expect(onChange).toHaveBeenCalledWith({ attribute: 'DARK' })
		})
	})

	describe('Spell e Trap', () => {
		it('should hide attribute and level for a Spell Card type', () => {
			setup({ type: 'Spell Card' })

			expect(
				screen.queryByRole('combobox', { name: 'Atributo' }),
			).not.toBeInTheDocument()
			expect(
				screen.queryByRole('combobox', { name: 'Nível' }),
			).not.toBeInTheDocument()
			expect(screen.getByRole('combobox', { name: 'Tipo' })).toBeEnabled()
		})

		it('should hide attribute and level for a Trap Card type', () => {
			setup({ type: 'Trap Card' })

			expect(
				screen.queryByRole('combobox', { name: 'Atributo' }),
			).not.toBeInTheDocument()
			expect(
				screen.queryByRole('combobox', { name: 'Nível' }),
			).not.toBeInTheDocument()
		})

		it('should only offer spell races for a Spell Card type', async () => {
			const { user } = setup({ type: 'Spell Card' })

			await user.click(screen.getByRole('combobox', { name: 'Raça' }))

			const list = await screen.findByRole('listbox')
			expect(
				within(list).getByRole('option', { name: 'Quick-Play' }),
			).toBeInTheDocument()
			expect(
				within(list).queryByRole('option', { name: 'Dragon' }),
			).not.toBeInTheDocument()
		})

		it('should keep attribute and level available for a monster type', () => {
			setup({ type: 'Effect Monster' })

			expect(screen.getByRole('combobox', { name: 'Atributo' })).toBeEnabled()
			expect(screen.getByRole('combobox', { name: 'Nível' })).toBeEnabled()
		})
	})

	describe('pílulas ativas', () => {
		it('should only offer a remove button for the active filters', () => {
			setup({ type: 'Effect Monster' })

			expect(
				screen.getByRole('button', { name: 'Remover filtro Tipo' }),
			).toBeInTheDocument()
			expect(
				screen.queryByRole('button', { name: 'Remover filtro Atributo' }),
			).not.toBeInTheDocument()
		})

		it('should remove only that filter, keeping the others', async () => {
			const { user, onChange } = setup({
				attribute: 'WATER',
				level: 4,
				sort: 'atk',
			})

			await user.click(
				screen.getByRole('button', { name: 'Remover filtro Atributo' }),
			)

			expect(onChange).toHaveBeenCalledWith({ level: 4, sort: 'atk' })
		})

		it('should not offer a remove button for the sort order', () => {
			setup({ sort: 'atk' })

			expect(
				screen.queryByRole('button', { name: /^Remover filtro/ }),
			).not.toBeInTheDocument()
		})
	})

	describe('limpar filtros', () => {
		it('should not show the clear button when everything is at its default', () => {
			setup()

			expect(
				screen.queryByRole('button', { name: 'Limpar filtros' }),
			).not.toBeInTheDocument()
		})

		it('should not show the clear button when only the sort order was changed', () => {
			setup({ sort: 'atk' })

			expect(
				screen.queryByRole('button', { name: 'Limpar filtros' }),
			).not.toBeInTheDocument()
		})

		it('should clear every filter but keep the sort order', async () => {
			const { user, onChange } = setup({ type: 'Effect Monster', sort: 'atk' })

			await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

			expect(onChange).toHaveBeenCalledWith({ sort: 'atk' })
		})

		it('should clear to an empty object when there is no sort order', async () => {
			const { user, onChange } = setup({ type: 'Effect Monster' })

			await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

			expect(onChange).toHaveBeenCalledWith({})
		})
	})
})

describe('FilterBar sort direction', () => {
	const flipButton = (label: string) =>
		screen.queryByRole('button', { name: `Inverter a ordem (${label})` })

	it('should not show the direction button without a sort field ("Padrão")', () => {
		setup({ attribute: 'DARK' })

		expect(
			screen.queryByRole('button', { name: /Inverter a ordem/ }),
		).toBeNull()
	})

	it.each([
		[{ sort: 'name', sortorder: 'asc' }, 'A → Z'],
		[{ sort: 'name', sortorder: 'desc' }, 'Z → A'],
		[{ sort: 'atk', sortorder: 'desc' }, 'Maior → menor'],
		[{ sort: 'level', sortorder: 'asc' }, 'Menor → maior'],
	] as const)('should show the direction of %o as "%s"', (filters, label) => {
		setup({ ...filters })

		expect(flipButton(label)).toBeInTheDocument()
	})

	it('should assume the default direction of the field when none is stored', () => {
		setup({ sort: 'def' })

		expect(flipButton('Maior → menor')).toBeInTheDocument()
	})

	it('should invert the direction and keep the field and the other filters', async () => {
		const { user, onChange } = setup({
			attribute: 'DARK',
			sort: 'name',
			sortorder: 'asc',
		})

		await user.click(flipButton('A → Z') as HTMLElement)

		expect(onChange).toHaveBeenCalledExactlyOnceWith({
			attribute: 'DARK',
			sort: 'name',
			sortorder: 'desc',
		})
	})

	it('should invert back from descending', async () => {
		const { user, onChange } = setup({ sort: 'atk', sortorder: 'desc' })

		await user.click(flipButton('Maior → menor') as HTMLElement)

		expect(onChange).toHaveBeenCalledExactlyOnceWith({
			sort: 'atk',
			sortorder: 'asc',
		})
	})

	it('should invert from the default direction when none is stored', async () => {
		const { user, onChange } = setup({ sort: 'level' })

		await user.click(flipButton('Maior → menor') as HTMLElement)

		expect(onChange).toHaveBeenCalledExactlyOnceWith({
			sort: 'level',
			sortorder: 'asc',
		})
	})

	it('should keep the direction button next to the sort pill, not as an option', async () => {
		const { user } = setup({ sort: 'name', sortorder: 'asc' })

		await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))

		// A direção não duplica a lista: continuam só os 4 campos (mais "Padrão")
		expect(screen.getAllByRole('option')).toHaveLength(5)
	})
})

describe('FilterBar with extra sort options', () => {
	const extraOptions = [{ value: 'x', label: 'Extra' }]
	const orderLabels = { asc: 'Do menor', desc: 'Do maior' }

	const setupExtra = (
		filters: SelectableFilters = {},
		extraValue = '',
		order: 'asc' | 'desc' = 'desc',
	) => {
		const user = userEvent.setup()
		const onChange = vi.fn()
		const onExtraChange = vi.fn()
		const onExtraOrderChange = vi.fn()
		render(
			<FilterBar
				filters={filters}
				onChange={onChange}
				extraSort={{
					options: extraOptions,
					value: extraValue,
					onChange: onExtraChange,
					order,
					onOrderChange: onExtraOrderChange,
					orderLabels,
				}}
			/>,
		)
		return { user, onChange, onExtraChange, onExtraOrderChange }
	}

	it('should list the extra option after the normal sorts', async () => {
		const { user } = setupExtra()

		await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))

		const labels = screen
			.getAllByRole('option')
			.map((option) => option.textContent)
		expect(labels).toEqual(['Padrão', 'Nome', 'ATK', 'DEF', 'Nível', 'Extra'])
	})

	it('should NOT show the extra option without the prop (Marketplace)', async () => {
		const { user } = setup()

		await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))

		expect(screen.queryByRole('option', { name: /Extra/ })).toBeNull()
	})

	it('should report the extra option and clear the normal sort', async () => {
		const { user, onChange, onExtraChange } = setupExtra({
			sort: 'atk',
			sortorder: 'desc',
			attribute: 'DARK',
		})

		await chooseOption(user, 'Ordenar por', 'Extra')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('x')
		// a direção da ordenação normal vai junto com o campo
		expect(onChange).toHaveBeenCalledExactlyOnceWith({ attribute: 'DARK' })
	})

	it('should not touch the normal filters when there is no normal sort to clear', async () => {
		const { user, onChange, onExtraChange } = setupExtra({ attribute: 'DARK' })

		await chooseOption(user, 'Ordenar por', 'Extra')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('x')
		expect(onChange).not.toHaveBeenCalled()
	})

	it('should clear the extra option when a normal sort is chosen', async () => {
		const { user, onChange, onExtraChange } = setupExtra({}, 'x')

		await chooseOption(user, 'Ordenar por', 'ATK')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('')
		// ATK começa pelo maior valor
		expect(onChange).toHaveBeenCalledWith({ sort: 'atk', sortorder: 'desc' })
	})

	it('should clear both when "Padrão" is chosen', async () => {
		const { user, onChange, onExtraChange } = setupExtra({}, 'x')

		await chooseOption(user, 'Ordenar por', 'Padrão')

		expect(onExtraChange).toHaveBeenCalledWith('')
		expect(onChange).toHaveBeenCalledWith({})
	})

	it('should show the chosen extra option on the pill', () => {
		setupExtra({}, 'x')

		expect(
			screen.getByRole('combobox', { name: 'Ordenar por' }),
		).toHaveTextContent('Ordenar: Extra')
	})

	it('should show the direction of the extra sort next to the pill', () => {
		setupExtra({}, 'x', 'desc')

		expect(
			screen.getByRole('button', { name: 'Inverter a ordem (Do maior)' }),
		).toBeInTheDocument()
	})

	it('should not show the direction button while the extra sort is not chosen', () => {
		setupExtra({}, '')

		expect(
			screen.queryByRole('button', { name: /Inverter a ordem/ }),
		).toBeNull()
	})

	it('should invert the direction of the extra sort without touching the filters', async () => {
		const { user, onChange, onExtraChange, onExtraOrderChange } = setupExtra(
			{},
			'x',
			'desc',
		)

		await user.click(
			screen.getByRole('button', { name: 'Inverter a ordem (Do maior)' }),
		)

		expect(onExtraOrderChange).toHaveBeenCalledExactlyOnceWith('asc')
		expect(onChange).not.toHaveBeenCalled()
		expect(onExtraChange).not.toHaveBeenCalled()
	})

	it('should invert back from ascending', async () => {
		const { user, onExtraOrderChange } = setupExtra({}, 'x', 'asc')

		await user.click(
			screen.getByRole('button', { name: 'Inverter a ordem (Do menor)' }),
		)

		expect(onExtraOrderChange).toHaveBeenCalledExactlyOnceWith('desc')
	})

	it('should not show the extra sort as an active filter (no remove button)', () => {
		setupExtra({}, 'x')

		expect(screen.queryByRole('button', { name: /Remover filtro/ })).toBeNull()
		expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull()
	})
})

describe('FilterBar with an extra filter', () => {
	const options = [
		{ value: 'a', label: 'Opção A' },
		{ value: 'b', label: 'Opção B' },
	]

	const setupFilter = (filters: SelectableFilters = {}, value = '') => {
		const user = userEvent.setup()
		const onChange = vi.fn()
		const onExtraChange = vi.fn()
		render(
			<FilterBar
				filters={filters}
				onChange={onChange}
				extraFilter={{
					label: 'Status',
					emptyLabel: 'Todos os status',
					options,
					value,
					onChange: onExtraChange,
				}}
			/>,
		)
		return { user, onChange, onExtraChange }
	}

	it('should render a select with the given label, like the other filters', () => {
		setupFilter()

		expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
			/^Status$/,
		)
	})

	it('should NOT render it without the prop (Marketplace)', () => {
		setup()

		expect(screen.queryByRole('combobox', { name: 'Status' })).toBeNull()
	})

	it('should offer the empty option and then the given ones', async () => {
		const { user } = setupFilter()

		await user.click(screen.getByRole('combobox', { name: 'Status' }))

		expect(
			screen.getAllByRole('option').map((option) => option.textContent),
		).toEqual(['Todos os status', 'Opção A', 'Opção B'])
	})

	it('should report the chosen value', async () => {
		const { user, onExtraChange } = setupFilter()

		await chooseOption(user, 'Status', 'Opção B')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('b')
	})

	it('should report an empty value when "Todos os status" is chosen', async () => {
		const { user, onExtraChange } = setupFilter({}, 'a')

		await chooseOption(user, 'Status', 'Todos os status')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('')
	})

	it('should show the chosen option on the pill, as an active filter with a remove button', async () => {
		const { user, onExtraChange } = setupFilter({}, 'a')

		expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
			'Status: Opção A',
		)
		await user.click(
			screen.getByRole('button', { name: 'Remover filtro Status' }),
		)

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('')
	})

	it('should show "Limpar filtros" when ONLY the extra filter is active, and clear it', async () => {
		const { user, onChange, onExtraChange } = setupFilter({}, 'a')

		await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

		expect(onExtraChange).toHaveBeenCalledWith('')
		expect(onChange).toHaveBeenCalledWith({})
	})

	it('should clear the normal filters and the extra one together, keeping the sort', async () => {
		const { user, onChange, onExtraChange } = setupFilter(
			{ attribute: 'DARK', sort: 'atk', sortorder: 'asc' },
			'b',
		)

		await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

		expect(onChange).toHaveBeenCalledWith({ sort: 'atk', sortorder: 'asc' })
		expect(onExtraChange).toHaveBeenCalledWith('')
	})

	it('should not show "Limpar filtros" when nothing is active', () => {
		setupFilter()

		expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull()
	})
})

describe('FilterPills and SortPill used on their own', () => {
	it('should render only the filter pills (and "Limpar filtros"), not the sort', () => {
		render(<FilterPills filters={{ attribute: 'DARK' }} onChange={vi.fn()} />)

		for (const name of ['Tipo', 'Atributo', 'Raça', 'Nível']) {
			expect(screen.getByRole('combobox', { name })).toBeInTheDocument()
		}
		expect(
			screen.getByRole('button', { name: 'Limpar filtros' }),
		).toBeInTheDocument()
		expect(
			screen.queryByRole('combobox', { name: 'Ordenar por' }),
		).not.toBeInTheDocument()
	})

	it('should render only the sort pill, with its direction button, not the filters', () => {
		render(
			<SortPill
				filters={{ sort: 'name', sortorder: 'asc' }}
				onChange={vi.fn()}
			/>,
		)

		expect(
			screen.getByRole('combobox', { name: 'Ordenar por' }),
		).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'Inverter a ordem (A → Z)' }),
		).toBeInTheDocument()
		for (const name of ['Tipo', 'Atributo', 'Raça', 'Nível']) {
			expect(screen.queryByRole('combobox', { name })).not.toBeInTheDocument()
		}
	})

	it('should change the sort through the same onChange the filters use', async () => {
		const user = userEvent.setup()
		const onChange = vi.fn()
		render(<SortPill filters={{ attribute: 'DARK' }} onChange={onChange} />)

		await chooseOption(user, 'Ordenar por', 'ATK')

		expect(onChange).toHaveBeenCalledExactlyOnceWith({
			attribute: 'DARK',
			sort: 'atk',
			sortorder: 'desc',
		})
	})
})
