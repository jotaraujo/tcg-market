import type { Profile } from '../generated/prisma/client'
import { prisma } from '../lib/prisma'
import type { AuthIdentity } from '../middleware/requireAuth'

/**
 * Garante que existe um Profile para quem está logado (criado no primeiro acesso).
 * Idempotente e seguro sob concorrência: o `upsert` vira um único
 * `INSERT … ON CONFLICT` no banco, então duas chamadas simultâneas não criam duas linhas.
 *
 * `update: { id }` (regravar o próprio id) e NÃO `update: {}`: com `update` vazio o Prisma
 * abandona o upsert nativo e emula com SELECT → INSERT, que duplica/estoura P2002 na corrida.
 * Como o `update` não toca no `name`, o nome gravado no 1º acesso permanece.
 */
export function ensureProfile(identity: AuthIdentity): Promise<Profile> {
	return prisma.profile.upsert({
		where: { id: identity.userId },
		create: { id: identity.userId, name: identity.name },
		update: { id: identity.userId },
	})
}

/**
 * Grava a URL da foto de perfil. `upsert` único: se o Profile ainda não existe (quem envia a foto
 * antes de abrir o perfil), ele é criado já com a foto, sem corrida entre SELECT e INSERT.
 * A URL já deve ter sido validada pelo chamador (ver `createAvatarUrlSchema`).
 */
export function setAvatarUrl(identity: AuthIdentity, avatarUrl: string): Promise<Profile> {
	return prisma.profile.upsert({
		where: { id: identity.userId },
		create: { id: identity.userId, name: identity.name, avatarUrl },
		update: { avatarUrl },
	})
}
