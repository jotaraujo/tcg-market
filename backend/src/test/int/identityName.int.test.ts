import { describe, expect, it } from 'vitest'
import { nameFromMetadata } from '../../lib/supabaseAuth'
import { NICKNAME_MAX, nicknameSchema, sanitizeIdentityName } from '../../schemas/nickname'

describe('sanitizeIdentityName', () => {
	it.each([
		['nome normal', 'Ana Souza', 'Ana Souza'],
		['apara as pontas', '  Ana  ', 'Ana'],
		['colapsa espaços e quebras de linha', 'Ana\n\n  Souza', 'Ana Souza'],
		['troca controle por espaço', 'Ana\tSouza', 'Ana Souza'],
		['tira zero-width e inversão de direção', 'A​n‮a', 'Ana'],
		['corta em 30 caracteres', 'a'.repeat(50), 'a'.repeat(30)],
		['corta sem partir emoji', '🐉'.repeat(40), '🐉'.repeat(30)],
		['não deixa espaço pendurado depois de cortar', `${'a'.repeat(29)} bbbb`, 'a'.repeat(29)],
	])('%s', (_nome, entrada, saida) => {
		expect(sanitizeIdentityName(entrada)).toBe(saida)
	})

	it.each([
		['vazio', ''],
		['só espaços', '   '],
		['1 caractere', 'a'],
		['só caracteres invisíveis', '​​​'],
		['número', 42],
		['objeto', { name: 'Ana' }],
		['nulo', null],
		['indefinido', undefined],
	])('devolve null para %s', (_nome, entrada) => {
		expect(sanitizeIdentityName(entrada)).toBeNull()
	})

	it('o que sai sempre passa no mesmo schema do PATCH (mesmas regras nos dois caminhos)', () => {
		for (const entrada of ['  Ana​  Souza ', 'x'.repeat(200), 'João\nPaulo', '🐉 Duelista']) {
			const limpo = sanitizeIdentityName(entrada)
			expect(limpo).not.toBeNull()
			expect(nicknameSchema.safeParse(limpo).success).toBe(true)
			expect(Array.from(limpo as string).length).toBeLessThanOrEqual(NICKNAME_MAX)
		}
	})
})

describe('nameFromMetadata', () => {
	it('prefere full_name (Google) a name (cadastro)', () => {
		expect(nameFromMetadata({ full_name: 'Ana Google', name: 'Apelido' })).toBe('Ana Google')
	})

	it('usa o name do cadastro quando não há full_name', () => {
		expect(nameFromMetadata({ name: 'Duelista Ana' })).toBe('Duelista Ana')
	})

	it('cai no name quando o full_name não serve depois de limpo', () => {
		expect(nameFromMetadata({ full_name: '​', name: 'Duelista Ana' })).toBe('Duelista Ana')
	})

	it('limpa o nome editado pelo usuário no próprio user_metadata', () => {
		expect(nameFromMetadata({ name: `  ${'x'.repeat(500)}\n<script>  ` })?.length).toBe(30)
	})

	it('sem metadata ou sem nome útil: null', () => {
		expect(nameFromMetadata(undefined)).toBeNull()
		expect(nameFromMetadata({})).toBeNull()
		expect(nameFromMetadata({ name: 7, full_name: null })).toBeNull()
	})
})
