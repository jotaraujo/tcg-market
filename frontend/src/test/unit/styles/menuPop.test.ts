import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Lido do disco: o Vitest esvazia CSS importado (`?raw` devolve ''), e aqui o texto é o que importa.
const css = readFileSync(
	resolve(process.cwd(), 'src/styles/globals.css'),
	'utf-8',
).replace(/\r\n/g, '\n')

// O jsdom não executa animações, então não dá para ver o menu "saindo". O que protegemos aqui é o
// contrato que faz a saída funcionar: o Radix só adia a remoção do menu se o estado "closed" tiver
// uma animação. Sem a regra de saída o menu some na hora, e ninguém percebe até olhar no navegador.
const rule = (selector: string) => {
	const start = css.indexOf(`${selector} {`)
	expect(start, `regra ${selector} não encontrada`).toBeGreaterThanOrEqual(0)
	return css.slice(start, css.indexOf('}', start) + 1)
}

describe('menu-pop animation', () => {
	it('should animate when the menu opens', () => {
		expect(css).toContain('@keyframes menu-pop-in')
		expect(rule('.menu-pop[data-state="open"]')).toMatch(
			/animation:\s*menu-pop-in\b/,
		)
	})

	it('should animate when the menu closes, so Radix waits before removing it', () => {
		expect(css).toContain('@keyframes menu-pop-out')
		expect(rule('.menu-pop[data-state="closed"]')).toMatch(
			/animation:\s*menu-pop-out\b/,
		)
	})

	it('should keep the final frame of the exit, so the menu does not flash back before it unmounts', () => {
		expect(rule('.menu-pop[data-state="closed"]')).toMatch(/\bforwards\b/)
	})

	it('should leave faster than it enters', () => {
		expect(rule('.menu-pop[data-state="open"]')).toContain('--dur-short')
		expect(rule('.menu-pop[data-state="closed"]')).toContain('--dur-micro')
	})

	it('should slide from the side the menu opens on', () => {
		expect(rule('.menu-pop')).toContain('--pop-shift: -4px')
		expect(rule('.menu-pop[data-side="top"]')).toContain('--pop-shift: 4px')
	})

	it('should use scale/translate, not transform, so Radix positioning is untouched', () => {
		const keyframes = css.slice(
			css.indexOf('@keyframes menu-pop-in'),
			css.indexOf('.menu-pop[data-state="open"]'),
		)
		expect(keyframes).toMatch(/\bscale:/)
		expect(keyframes).toMatch(/\btranslate:/)
		expect(keyframes).not.toMatch(/\btransform:/)
	})
})
