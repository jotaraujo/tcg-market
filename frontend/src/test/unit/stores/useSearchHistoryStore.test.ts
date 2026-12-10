import {
	SEARCH_HISTORY_STORAGE_KEY,
	useSearchHistoryStore,
} from '@/stores/useSearchHistoryStore'

const stored = () => {
	const raw = localStorage.getItem(SEARCH_HISTORY_STORAGE_KEY)
	return raw ? JSON.parse(raw) : null
}

describe('useSearchHistoryStore', () => {
	beforeEach(() => {
		localStorage.clear()
		useSearchHistoryStore.setState({ terms: [] })
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('should add terms, most recent first, and write them to localStorage', () => {
		const { add } = useSearchHistoryStore.getState()

		add('Exodia')
		add('Dark Magician')

		expect(useSearchHistoryStore.getState().terms).toEqual([
			'Dark Magician',
			'Exodia',
		])
		expect(stored().state.terms).toEqual(['Dark Magician', 'Exodia'])
	})

	it('should store only the data, never the functions', () => {
		useSearchHistoryStore.getState().add('Exodia')

		expect(Object.keys(stored().state)).toEqual(['terms'])
	})

	it('should not rewrite the storage when the term is invalid', () => {
		const setItem = vi.spyOn(Storage.prototype, 'setItem')

		useSearchHistoryStore.getState().add(' a ')

		expect(setItem).not.toHaveBeenCalled()
		expect(useSearchHistoryStore.getState().terms).toEqual([])
	})

	it('should remove one term and clear everything', () => {
		const { add, remove, clear } = useSearchHistoryStore.getState()
		add('Exodia')
		add('Blue-Eyes')

		remove('exodia')
		expect(useSearchHistoryStore.getState().terms).toEqual(['Blue-Eyes'])
		expect(stored().state.terms).toEqual(['Blue-Eyes'])

		clear()
		expect(useSearchHistoryStore.getState().terms).toEqual([])
		expect(stored().state.terms).toEqual([])
	})

	it('should load the saved history when the page opens', async () => {
		localStorage.setItem(
			SEARCH_HISTORY_STORAGE_KEY,
			JSON.stringify({ state: { terms: ['Exodia', 'Blue-Eyes'] }, version: 1 }),
		)

		await useSearchHistoryStore.persist.rehydrate()

		expect(useSearchHistoryStore.getState().terms).toEqual([
			'Exodia',
			'Blue-Eyes',
		])
	})

	it('should clean what came from the disk, because the user can edit it', async () => {
		localStorage.setItem(
			SEARCH_HISTORY_STORAGE_KEY,
			JSON.stringify({
				state: {
					terms: [
						'  Exodia ',
						'exodia',
						42,
						null,
						'a',
						'x'.repeat(500),
						'Blue-Eyes',
					],
				},
				version: 1,
			}),
		)

		await useSearchHistoryStore.persist.rehydrate()

		expect(useSearchHistoryStore.getState().terms).toEqual([
			'Exodia',
			'Blue-Eyes',
		])
	})

	it.each([
		['an unexpected shape', { state: { terms: 'not a list' }, version: 1 }],
		['no terms at all', { state: {}, version: 1 }],
		['a null state', { state: null, version: 1 }],
	])('should start empty when the saved data has %s', async (_name, saved) => {
		localStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify(saved))

		await useSearchHistoryStore.persist.rehydrate()

		expect(useSearchHistoryStore.getState().terms).toEqual([])
	})

	it('should start empty, without crashing, when the saved text is not even JSON', async () => {
		localStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, '{not json')

		await expect(
			useSearchHistoryStore.persist.rehydrate(),
		).resolves.not.toThrow()

		expect(useSearchHistoryStore.getState().terms).toEqual([])
	})

	it('should keep working in memory when the browser refuses to save (full quota, private tab)', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('quota', 'QuotaExceededError')
		})

		expect(() => useSearchHistoryStore.getState().add('Exodia')).not.toThrow()
		expect(useSearchHistoryStore.getState().terms).toEqual(['Exodia'])
	})

	it('should start empty, without crashing, when the browser blocks reading the storage', async () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('blocked', 'SecurityError')
		})

		await expect(
			useSearchHistoryStore.persist.rehydrate(),
		).resolves.not.toThrow()

		expect(useSearchHistoryStore.getState().terms).toEqual([])
	})
})
