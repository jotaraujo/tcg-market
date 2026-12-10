import { z } from 'zod'

export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 30

// Letras, números, espaço, pontuação, emoji... tudo, MENOS caracteres de controle (quebra de
// linha, tab) e de formatação (zero-width, direção do texto): eles criam nomes "invisíveis" ou
// que embaralham a tela. Um ZWJ dentro de um emoji composto também cai aqui; é o lado seguro.
const NO_CONTROL_OR_FORMAT = /^[^\p{Cc}\p{Cf}]+$/u

/**
 * Apelido de exibição. Não é login nem precisa ser único: só um nome mostrado no perfil e no
 * header. O `.trim()` roda ANTES dos limites, então "  a " (1 letra) é recusado e " Ana " vira
 * "Ana". A mesma regra existe no frontend (`lib/validations/nicknameSchema.ts`): mudou aqui,
 * mude lá.
 */
export const nicknameSchema = z
	.string()
	.trim()
	.min(NICKNAME_MIN)
	.max(NICKNAME_MAX)
	.regex(NO_CONTROL_OR_FORMAT)

const CONTROL = /\p{Cc}/gu
const FORMAT = /\p{Cf}/gu

/**
 * Nome que vem do TOKEN (`user_metadata.full_name`/`name`), usado só para criar o Profile no
 * primeiro acesso. Ao contrário do `PATCH`, aqui NÃO se recusa: `user_metadata` é editável pelo
 * próprio usuário (e o Google manda o nome que quiser), então o valor é limpo para obedecer às
 * mesmas regras do `nicknameSchema` (sem controle/formatação, espaços colapsados, no máximo
 * 30 caracteres) e, se sobrar menos de 2, vira `null` (o app mostra o e-mail no lugar).
 * Qualquer coisa que não seja string também vira `null`.
 */
export function sanitizeIdentityName(value: unknown): string | null {
	if (typeof value !== 'string') return null

	// Controle (quebra de linha, tab) separa palavras: vira espaço. Formatação (zero-width, direção do
	// texto) é invisível no meio da palavra: some, sem deixar espaço.
	const cleaned = value.replace(CONTROL, ' ').replace(FORMAT, '').replace(/\s+/g, ' ').trim()
	// Array.from conta caracteres de verdade; slice cortaria um emoji ao meio.
	const name = Array.from(cleaned).slice(0, NICKNAME_MAX).join('').trim()

	return Array.from(name).length >= NICKNAME_MIN ? name : null
}
