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
