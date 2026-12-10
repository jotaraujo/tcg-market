import { useEffect, useState } from 'react'

// Quanto o elemento fica montado depois de fechar, para a animação de saída terminar. A saída
// do `.menu-pop` dura `--dur-micro` (120ms, ver `globals.css`) e termina em `forwards` (fica
// invisível); a folga evita cortar o último quadro. Mudou a duração lá, mude aqui.
export const EXIT_MS = 160

// Deixa um elemento condicional animar a SAÍDA. Com `{open && <X />}` o X some no mesmo instante
// e só a entrada anima. Aqui `mounted` continua `true` por `exitMs` depois que `open` vira
// `false`; `state` é o `data-state` que o CSS lê para escolher entrada ou saída.
//
// Um timer (e não `animationend`) porque ele funciona igual sem animação: no jsdom, com
// "reduzir movimento" e com a aba em segundo plano, `animationend` pode nunca chegar.
export const usePresence = (open: boolean, exitMs = EXIT_MS) => {
	const [mounted, setMounted] = useState(open)

	// Abriu: monta já neste render, sem esperar um efeito (a entrada começa no 1º quadro).
	if (open && !mounted) setMounted(true)

	useEffect(() => {
		if (open) return

		const timer = setTimeout(() => setMounted(false), exitMs)
		return () => clearTimeout(timer)
	}, [open, exitMs])

	return {
		mounted: open || mounted,
		state: open ? ('open' as const) : ('closed' as const),
	}
}
