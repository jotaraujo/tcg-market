import { nicknameSchema } from '@/lib/validations/nicknameSchema'

describe('nicknameSchema', () => {
	it.each([
		['mínimo de 2', 'Jo', 'Jo'],
		['máximo de 30', 'a'.repeat(30), 'a'.repeat(30)],
		['com acento e espaço', 'João Paulo', 'João Paulo'],
		['emoji', 'Duelista 🐉', 'Duelista 🐉'],
		['apara as pontas', '  Ana  ', 'Ana'],
	])('should accept %s', (_name, input, output) => {
		expect(nicknameSchema.parse(input)).toBe(output)
	})

	it.each([
		['empty', '', 'Informe um nickname.'],
		['only spaces', '     ', 'Informe um nickname.'],
		['1 character', 'a', /pelo menos 2/],
		// O trim vem ANTES do mínimo: 1 letra cercada de espaços continua sendo 1 letra.
		['1 letter padded with spaces', '  a  ', /pelo menos 2/],
		['31 characters', 'a'.repeat(31), /no máximo 30/],
		['a line break', 'Ana\nSilva', /quebras de linha/],
		['a tab', 'Ana\tSilva', /quebras de linha/],
		['a zero-width space', 'An​a', /invisíveis/],
		['a text direction mark', 'Ana‮aca', /invisíveis/],
	])('should refuse %s', (_name, input, message) => {
		const result = nicknameSchema.safeParse(input)

		expect(result.success).toBe(false)
		expect(result.error?.issues[0]?.message).toMatch(message)
	})
})
