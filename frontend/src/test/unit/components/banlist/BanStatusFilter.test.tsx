import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import BanStatusFilter from '@/components/banlist/BanStatusFilter'
import type { BanStatus } from '@/types/card'

const setup = (status?: BanStatus) => {
	const user = userEvent.setup()
	const onChange = vi.fn()
	render(<BanStatusFilter status={status} onChange={onChange} />)
	return { user, onChange }
}

const pressed = (name: string) =>
	screen.getByRole('button', { name }).getAttribute('aria-pressed')

describe('BanStatusFilter', () => {
	it('should be a labelled group with the four options', () => {
		setup()

		const group = screen.getByRole('group', { name: 'Status na banlist' })
		expect(group).toBeInTheDocument()
		expect(
			screen.getAllByRole('button').map((button) => button.textContent),
		).toEqual(['Todas', 'Proibidas', 'Limitadas', 'Semi-limitadas'])
	})

	it('should mark "Todas" as chosen when there is no status', () => {
		setup()

		expect(pressed('Todas')).toBe('true')
		expect(pressed('Proibidas')).toBe('false')
	})

	it.each([
		['Forbidden', 'Proibidas'],
		['Limited', 'Limitadas'],
		['Semi-Limited', 'Semi-limitadas'],
	] as const)('should mark the button of "%s" as chosen', (status, name) => {
		setup(status)

		expect(pressed(name)).toBe('true')
		expect(pressed('Todas')).toBe('false')
	})

	it.each([
		['Proibidas', 'Forbidden'],
		['Limitadas', 'Limited'],
		['Semi-limitadas', 'Semi-Limited'],
	] as const)('should report "%s" as the status %s', async (name, status) => {
		const { user, onChange } = setup()

		await user.click(screen.getByRole('button', { name }))

		expect(onChange).toHaveBeenCalledExactlyOnceWith(status)
	})

	it('should report no status (undefined) when "Todas" is pressed', async () => {
		const { user, onChange } = setup('Limited')

		await user.click(screen.getByRole('button', { name: 'Todas' }))

		expect(onChange).toHaveBeenCalledExactlyOnceWith(undefined)
	})
})
