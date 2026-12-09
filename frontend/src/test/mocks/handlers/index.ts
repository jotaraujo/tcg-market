import { exchangeHandlers } from './exchange'
import { meHandlers } from './me'
import { proxyHandlers } from './proxy'
import { ygoprodeckHandlers } from './ygoprodeck'

export const handlers = [
	...exchangeHandlers,
	...ygoprodeckHandlers,
	...proxyHandlers,
	...meHandlers,
]
