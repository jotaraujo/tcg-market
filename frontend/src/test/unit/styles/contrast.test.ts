import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Lê os tokens direto do CSS e calcula o contraste WCAG: se alguém clarear o fundo ou
// escurecer a borda, o teste avisa antes de o campo voltar a sumir.
const css = readFileSync(
	resolve(process.cwd(), 'src/styles/globals.css'),
	'utf-8',
).replace(/\r\n/g, '\n')

type Rgb = [number, number, number]

const token = (name: string): { l: number; c: number; h: number } => {
	const match = css.match(
		new RegExp(
			String.raw`--color-${name}:\s*oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)`,
		),
	)
	if (!match) throw new Error(`token --color-${name} não encontrado`)
	return { l: Number(match[1]) / 100, c: Number(match[2]), h: Number(match[3]) }
}

// OKLCH -> sRGB linear (matrizes de Björn Ottosson), cortado ao gamut.
const toLinearRgb = ({ l, c, h }: { l: number; c: number; h: number }): Rgb => {
	const a = c * Math.cos((h * Math.PI) / 180)
	const b = c * Math.sin((h * Math.PI) / 180)
	const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
	const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
	const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
	const clamp = (v: number) => Math.min(1, Math.max(0, v))
	return [
		clamp(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
		clamp(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
		clamp(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_),
	]
}

const luminance = (name: string) => {
	const [r, g, b] = toLinearRgb(token(name))
	return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const contrast = (a: string, b: string) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
	return (hi + 0.05) / (lo + 0.05)
}

describe('contrast of the design tokens', () => {
	// WCAG 1.4.11: o limite de um campo precisa de 3:1 (o `rule`, de divisor, não chega lá).
	it.each([
		'paper',
		'paper-2',
	])('should keep the control border at 3:1 or more against %s', (surface) => {
		expect(contrast('control', surface)).toBeGreaterThanOrEqual(3)
	})

	// WCAG 1.4.3: texto normal precisa de 4,5:1. O `ink-3` (56%) tinha 4,26:1 sobre o fundo.
	it.each([
		['ink-3', 'paper'],
		['ink-3', 'paper-2'],
		['subtle', 'paper'],
		['subtle', 'paper-2'],
		['ink-2', 'paper-3'],
	])('should keep %s text at 4.5:1 or more on %s', (text, surface) => {
		expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5)
	})

	it('should keep the prose size at 14px or more, above the 12.8px label size', () => {
		const size = (name: string) =>
			Number(
				css.match(new RegExp(String.raw`--text-${name}:\s*([\d.]+)rem`))?.[1],
			)

		expect(size('prose')).toBeGreaterThanOrEqual(0.875)
		expect(size('prose')).toBeGreaterThan(size('sm'))
	})

	it('should still treat the rule token as a quiet divider (below 3:1)', () => {
		expect(contrast('rule', 'paper')).toBeLessThan(3)
	})
})
