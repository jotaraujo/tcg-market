import { act, renderHook } from '@testing-library/react'
import { EXIT_MS, usePresence } from '@/hooks/usePresence'

describe('usePresence', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	const setup = (open: boolean) =>
		renderHook(({ open }) => usePresence(open), { initialProps: { open } })

	it('should start unmounted when closed and mounted when open', () => {
		expect(setup(false).result.current).toEqual({
			mounted: false,
			state: 'closed',
		})
		expect(setup(true).result.current).toEqual({ mounted: true, state: 'open' })
	})

	it('should mount in the very render that opens, with no wait', () => {
		const { result, rerender } = setup(false)

		rerender({ open: true })

		expect(result.current).toEqual({ mounted: true, state: 'open' })
	})

	it('should stay mounted as "closed" for EXIT_MS after closing, then unmount', () => {
		const { result, rerender } = setup(true)

		rerender({ open: false })
		expect(result.current).toEqual({ mounted: true, state: 'closed' })

		act(() => {
			vi.advanceTimersByTime(EXIT_MS - 1)
		})
		expect(result.current.mounted).toBe(true)

		act(() => {
			vi.advanceTimersByTime(1)
		})
		expect(result.current).toEqual({ mounted: false, state: 'closed' })
	})

	it('should cancel the unmount when it reopens during the exit', () => {
		const { result, rerender } = setup(true)

		rerender({ open: false })
		act(() => {
			vi.advanceTimersByTime(EXIT_MS / 2)
		})
		rerender({ open: true })
		act(() => {
			vi.advanceTimersByTime(EXIT_MS * 5)
		})

		expect(result.current).toEqual({ mounted: true, state: 'open' })
	})

	it('should leave no timer running after unmounting the component', () => {
		const { rerender, unmount } = setup(true)
		rerender({ open: false })

		unmount()

		expect(vi.getTimerCount()).toBe(0)
	})
})
