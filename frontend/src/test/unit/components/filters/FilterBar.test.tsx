import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import FilterBar from '@/components/filters/FilterBar'
import { chooseOption } from '@/test/utils'
import type { SelectableFilters } from '@/types/filters'

const setup = (filters: SelectableFilters = {}) => {
	const user = userEvent.setup()
	const onChange = vi.fn()
	render(<FilterBar filters={filters} onChange={onChange} />)
	return { user, onChange }
}

describe('FilterBar', () => {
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

describe('FilterBar with extra sort options', () => {
	const extraOptions = [
		{ value: 'x-asc', label: 'Extra: do menor ao maior', shortLabel: 'Menor' },
		{ value: 'x-desc', label: 'Extra: do maior ao menor' },
	]

	const setupExtra = (filters: SelectableFilters = {}, extraValue = '') => {
		const user = userEvent.setup()
		const onChange = vi.fn()
		const onExtraChange = vi.fn()
		render(
			<FilterBar
				filters={filters}
				onChange={onChange}
				extraSort={{
					options: extraOptions,
					value: extraValue,
					onChange: onExtraChange,
				}}
			/>,
		)
		return { user, onChange, onExtraChange }
	}

	it('should list the extra options after the normal sorts', async () => {
		const { user } = setupExtra()

		await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))

		const labels = screen
			.getAllByRole('option')
			.map((option) => option.textContent)
		expect(labels).toEqual([
			'Padrão',
			'Nome',
			'ATK',
			'DEF',
			'Nível',
			'Extra: do menor ao maior',
			'Extra: do maior ao menor',
		])
	})

	it('should NOT show the extra options without the prop (Marketplace)', async () => {
		const { user } = setup()

		await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))

		expect(screen.queryByRole('option', { name: /Extra/ })).toBeNull()
	})

	it('should report the extra option and clear the normal sort', async () => {
		const { user, onChange, onExtraChange } = setupExtra({
			sort: 'atk',
			attribute: 'DARK',
		})

		await chooseOption(user, 'Ordenar por', 'Extra: do menor ao maior')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('x-asc')
		expect(onChange).toHaveBeenCalledExactlyOnceWith({ attribute: 'DARK' })
	})

	it('should not touch the normal filters when there is no normal sort to clear', async () => {
		const { user, onChange, onExtraChange } = setupExtra({ attribute: 'DARK' })

		await chooseOption(user, 'Ordenar por', 'Extra: do menor ao maior')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('x-asc')
		expect(onChange).not.toHaveBeenCalled()
	})

	it('should clear the extra option when a normal sort is chosen', async () => {
		const { user, onChange, onExtraChange } = setupExtra({}, 'x-asc')

		await chooseOption(user, 'Ordenar por', 'ATK')

		expect(onExtraChange).toHaveBeenCalledExactlyOnceWith('')
		// ATK começa pelo maior valor
		expect(onChange).toHaveBeenCalledWith({ sort: 'atk', sortorder: 'desc' })
	})

	it('should clear both when "Padrão" is chosen', async () => {
		const { user, onChange, onExtraChange } = setupExtra({}, 'x-asc')

		await chooseOption(user, 'Ordenar por', 'Padrão')

		expect(onExtraChange).toHaveBeenCalledWith('')
		expect(onChange).toHaveBeenCalledWith({})
	})

	it('should show the short label of the chosen extra option on the pill', () => {
		setupExtra({}, 'x-asc')

		expect(
			screen.getByRole('combobox', { name: 'Ordenar por' }),
		).toHaveTextContent('Ordenar: Menor')
	})

	it('should fall back to the full label when there is no short one', () => {
		setupExtra({}, 'x-desc')

		expect(
			screen.getByRole('combobox', { name: 'Ordenar por' }),
		).toHaveTextContent('Ordenar: Extra: do maior ao menor')
	})

	it('should not show the extra sort as an active filter (no remove button)', () => {
		setupExtra({}, 'x-asc')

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
