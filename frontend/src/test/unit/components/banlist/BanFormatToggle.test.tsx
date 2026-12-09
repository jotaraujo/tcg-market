import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import BanFormatToggle from '@/components/banlist/BanFormatToggle'

describe('BanFormatToggle', () => {
	it('should be a labelled group with TCG and OCG', () => {
		render(<BanFormatToggle format='tcg' onChange={vi.fn()} />)

		expect(
			screen.getByRole('group', { name: 'Formato da banlist' }),
		).toBeInTheDocument()
		expect(
			screen.getAllByRole('button').map((button) => button.textContent),
		).toEqual(['TCG', 'OCG'])
	})

	it('should mark only the chosen format as pressed', () => {
		render(<BanFormatToggle format='ocg' onChange={vi.fn()} />)

		expect(screen.getByRole('button', { name: 'OCG' })).toHaveAttribute(
			'aria-pressed',
			'true',
		)
		expect(screen.getByRole('button', { name: 'TCG' })).toHaveAttribute(
			'aria-pressed',
			'false',
		)
	})

	it('should report the format that was pressed', async () => {
		const user = userEvent.setup()
		const onChange = vi.fn()
		render(<BanFormatToggle format='tcg' onChange={onChange} />)

		await user.click(screen.getByRole('button', { name: 'OCG' }))

		expect(onChange).toHaveBeenCalledExactlyOnceWith('ocg')
	})
})
