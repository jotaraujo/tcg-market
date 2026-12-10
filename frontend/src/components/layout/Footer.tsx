// Rodapé "Statement" (Ft5 do DESIGN.md): uma frase grande de despedida e, abaixo de um fio,
// a linha de créditos. Fica no fim da rolagem de qualquer página.
//
// O `relative` do <footer> é necessário: o texto `sr-only` do link é `position:absolute` e, sem um
// ancestral posicionado, escapa do <main> e estica a rolagem da JANELA (a barra extra que apareceu).
const REPO_URL = 'https://github.com/jotaraujo/tcg-market'

const Footer = () => (
	<footer className='relative mx-auto mt-lg w-full max-w-288 px-md pb-md sm:px-lg'>
		<p className='font-display text-[clamp(1.75rem,min(5vw,5.5vh),3.25rem)] leading-[1.15] font-semibold text-balance text-ink'>
			Seu próximo trade começa aqui.
		</p>

		<div className='mt-lg flex flex-wrap items-center justify-between gap-x-lg gap-y-xs border-t border-rule pt-md text-sm text-ink-2'>
			<p>
				<span className='font-display font-semibold text-ink'>TCG Market</span>{' '}
				· {new Date().getFullYear()}
			</p>
			<p>Dados de YGOPRODECK e JustTCG</p>
			<a
				href={REPO_URL}
				target='_blank'
				rel='noopener noreferrer'
				className='rounded-pill px-xs py-2xs text-ink underline underline-offset-4 transition-colors duration-(--dur-short) hover:text-brand-hover focus-visible:outline-2 focus-visible:outline-focus'
			>
				GitHub<span className='sr-only'> (abre em outra aba)</span>
			</a>
		</div>
	</footer>
)

export default Footer
