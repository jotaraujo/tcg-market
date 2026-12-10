import { z } from 'zod'

export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 30

// Tudo que se vê, menos caracteres de controle (quebra de linha, tab) e de formatação
// (zero-width, direção do texto): eles criam nomes "invisíveis" ou que embaralham a tela.
const NO_CONTROL_OR_FORMAT = /^[^\p{Cc}\p{Cf}]+$/u

/**
 * Apelido de exibição. Mesma regra do backend (`backend/src/schemas/nickname.ts`): mudou aqui,
 * mude lá. O `.trim()` roda antes dos limites, então "  a " (1 letra) é recusado e " Ana "
 * vira "Ana". O primeiro `min(1)` dá a mensagem do campo vazio.
 */
export const nicknameSchema = z
	.string()
	.trim()
	.min(1, { error: 'Informe um nickname.' })
	.min(NICKNAME_MIN, {
		error: `O nickname deve ter pelo menos ${NICKNAME_MIN} caracteres.`,
	})
	.max(NICKNAME_MAX, {
		error: `O nickname pode ter no máximo ${NICKNAME_MAX} caracteres.`,
	})
	.regex(NO_CONTROL_OR_FORMAT, {
		error: 'O nickname não pode ter quebras de linha nem caracteres invisíveis.',
	})

export const nicknameFormSchema = z.object({ nickname: nicknameSchema })

export type NicknameForm = z.infer<typeof nicknameFormSchema>
