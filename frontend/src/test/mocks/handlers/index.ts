import { exchangeHandlers } from './exchange'
import { favoritesHandlers } from './favorites'
import { meHandlers } from './me'
import { proxyHandlers } from './proxy'
import { ygoprodeckHandlers } from './ygoprodeck'

export const handlers = [
	...exchangeHandlers,
	...ygoprodeckHandlers,
	...proxyHandlers,
	...meHandlers,
	...favoritesHandlers,
]
