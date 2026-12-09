import { z } from 'zod'

/**
 * id da carta na YGOPRODECK: só dígitos, 1 a 10. Estrito de propósito: o valor vira
 * parâmetro de query e chave de cache; nada além de número deve passar daqui.
 * `z.string()` já recusa número, null e undefined (42 → inválido; a API manda string).
 */
export const cardIdSchema = z.string().regex(/^\d{1,10}$/)
