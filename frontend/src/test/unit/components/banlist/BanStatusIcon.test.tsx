import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import forbiddenIcon from '@/assets/forbidden-icon.svg'
import limitedIcon from '@/assets/limited-icon.svg'
import semiLimitedIcon from '@/assets/semi-limited-icon.svg'
import BanStatusIcon from '@/components/banlist/BanStatusIcon'
import type { BanStatus } from '@/types/card'

const STATUSES: [BanStatus, string][] = [
	['Forbidden', 'Proibida'],
	['Limited', 'Limitada'],
	['Semi-Limited', 'Semi-limitada'],
]

describe('BanStatusIcon', () => {
	it.each(
		STATUSES,
	)('should be an image named after "%s" (%s)', (status, name) => {
		render(<BanStatusIcon status={status} />)

		// O ícone é a única pista visual: o nome acessível carrega o significado
		expect(screen.getByRole('img', { name })).toBeInTheDocument()
	})

	it.each(
		STATUSES,
	)('should explain "%s" on hover with a title', (status, name) => {
		render(<BanStatusIcon status={status} />)

		expect(screen.getByRole('img', { name })).toHaveAttribute('title', name)
	})

	it.each([
		['Forbidden', 'Proibida', forbiddenIcon],
		['Limited', 'Limitada', limitedIcon],
		['Semi-Limited', 'Semi-limitada', semiLimitedIcon],
	] as const)('should use the right file for "%s"', (status, name, file) => {
		render(<BanStatusIcon status={status} />)

		expect(file).toBeTruthy()
		expect(screen.getByRole('img', { name })).toHaveAttribute('src', file)
	})

	it('should use a different file for each status', () => {
		expect(new Set([forbiddenIcon, limitedIcon, semiLimitedIcon]).size).toBe(3)
	})

	it('should accept a className for the size and position', () => {
		render(<BanStatusIcon status='Forbidden' className='size-8' />)

		expect(screen.getByRole('img', { name: 'Proibida' })).toHaveClass('size-8')
	})
})
