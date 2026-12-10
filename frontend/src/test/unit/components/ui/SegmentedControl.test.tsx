import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SegmentedControl from '@/components/ui/SegmentedControl'

const OPTIONS = [
	{ value: 'a', label: 'A' },
	{ value: 'b', label: 'B' },
	{ value: 'c', label: 'C' },
]

// O jsdom não anima; o que se testa é a posição que o CSS vai usar para deslizar a pílula.
const indicator = () =>
	document.querySelector('[data-slot="segment-indicator"]') as HTMLElement
const track = () => indicator().parentElement as HTMLElement

describe('SegmentedControl', () => {
	it('should place the sliding pill under the chosen option on the first render', () => {
		render(
			<SegmentedControl
				label='Letra'
				options={OPTIONS}
				value='c'
				onChange={vi.fn()}
			/>,
		)

		expect(track().style.getPropertyValue('--segment-index')).toBe('2')
		expect(track().style.getPropertyValue('--segment-count')).toBe('3')
	})

	it('should move the pill when the value changes, keeping the same element so it can slide', () => {
		const { rerender } = render(
			<SegmentedControl
				label='Letra'
				options={OPTIONS}
				value='a'
				onChange={vi.fn()}
			/>,
		)
		const pill = indicator()
		expect(track().style.getPropertyValue('--segment-index')).toBe('0')

		rerender(
			<SegmentedControl
				label='Letra'
				options={OPTIONS}
				value='b'
				onChange={vi.fn()}
			/>,
		)

		expect(indicator()).toBe(pill)
		expect(track().style.getPropertyValue('--segment-index')).toBe('1')
	})

	it('should keep the pill on the first option when the value matches none', () => {
		render(
			<SegmentedControl
				label='Letra'
				options={OPTIONS}
				value={'x' as 'a'}
				onChange={vi.fn()}
			/>,
		)

		expect(track().style.getPropertyValue('--segment-index')).toBe('0')
	})

	it('should hide the pill from assistive technology and not count it as a button', () => {
		render(
			<SegmentedControl
				label='Letra'
				options={OPTIONS}
				value='a'
				onChange={vi.fn()}
			/>,
		)

		expect(indicator()).toHaveAttribute('aria-hidden', 'true')
		expect(screen.getAllByRole('button')).toHaveLength(3)
	})

	it('should still report the pressed option', async () => {
		const user = userEvent.setup()
		const onChange = vi.fn()
		render(
			<SegmentedControl
				label='Letra'
				options={OPTIONS}
				value='a'
				onChange={onChange}
			/>,
		)

		await user.click(screen.getByRole('button', { name: 'C' }))

		expect(onChange).toHaveBeenCalledExactlyOnceWith('c')
	})
})
