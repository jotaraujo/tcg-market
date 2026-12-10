import { render, screen } from '@testing-library/react'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from '@/components/ui/popover'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from '@/components/ui/select'

// Os três tipos de menu flutuante usam a mesma classe de animação (definida em globals.css e
// protegida por menuPop.test.ts). Se um deles perder a classe, volta a aparecer e sumir seco.
describe('menu-pop on floating menus', () => {
	it('should be on the Select options (filters and sort)', () => {
		render(
			<Select defaultOpen value='a'>
				<SelectTrigger aria-label='Ordenar por' />
				<SelectContent aria-label='Ordenar por'>
					<SelectItem value='a'>A</SelectItem>
				</SelectContent>
			</Select>,
		)

		expect(screen.getByRole('listbox')).toHaveClass('menu-pop')
	})

	it('should be on the Popover (collection search)', () => {
		render(
			<Popover defaultOpen>
				<PopoverTrigger>abrir</PopoverTrigger>
				<PopoverContent>conteúdo</PopoverContent>
			</Popover>,
		)

		expect(
			screen.getByText('conteúdo').closest('[data-slot="popover-content"]'),
		).toHaveClass('menu-pop')
	})

	it('should be on the DropdownMenu (account)', () => {
		render(
			<DropdownMenu defaultOpen>
				<DropdownMenuTrigger>abrir</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem>item</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>,
		)

		expect(screen.getByRole('menu')).toHaveClass('menu-pop')
	})
})
