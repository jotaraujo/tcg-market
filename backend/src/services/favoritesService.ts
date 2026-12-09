import { prisma } from '../lib/prisma'

/** Teto de favoritos por usuário (proposta; o PRD deixa o valor "a definir"). */
export const MAX_FAVORITES_PER_USER = 200

export class FavoritesLimitError extends Error {
	constructor() {
		super(`Limite de ${MAX_FAVORITES_PER_USER} favoritos atingido.`)
		this.name = 'FavoritesLimitError'
	}
}

/** cardIds do usuário, do mais novo para o mais antigo (id desempata o mesmo instante). */
export async function listFavorites(userId: string): Promise<string[]> {
	const rows = await prisma.favoriteCard.findMany({
		where: { userId },
		orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
		select: { cardId: true },
	})
	return rows.map((row) => row.cardId)
}

/**
 * Favorita uma carta. Idempotente: repetir não duplica nem falha, mesmo no teto.
 * Pressupõe que o Profile já existe (a rota chama `ensureProfile` antes).
 */
export async function addFavorite(userId: string, cardId: string): Promise<void> {
	await prisma.$transaction(async (tx) => {
		// Trava a linha do Profile até o fim da transação: duas chamadas do MESMO usuário
		// passam a fila uma de cada vez. Sem isto, as duas leem count = 199, as duas passam
		// e o usuário termina com 201. Usuários diferentes não se bloqueiam (linhas diferentes).
		await tx.$queryRaw`select id from "Profile" where id = ${userId}::uuid for update`

		const already = await tx.favoriteCard.findUnique({
			where: { userId_cardId: { userId, cardId } },
			select: { id: true },
		})
		if (already) return

		const total = await tx.favoriteCard.count({ where: { userId } })
		if (total >= MAX_FAVORITES_PER_USER) throw new FavoritesLimitError()

		await tx.favoriteCard.create({ data: { userId, cardId } })
	})
}

/** Remove o favorito do dono. Idempotente: se não existe, não faz nada. */
export async function removeFavorite(userId: string, cardId: string): Promise<void> {
	// `userId` no filtro: ninguém remove favorito de outro usuário, mesmo sabendo o cardId.
	await prisma.favoriteCard.deleteMany({ where: { userId, cardId } })
}
