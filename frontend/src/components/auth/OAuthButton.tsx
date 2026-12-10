import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { safeRedirectPath } from '@/lib/redirect'
import { Button } from '../ui/button'
import googleG from '@/assets/google-g.svg'

interface OAuthButtonProps {
	// Destino pedido antes do login (/login?redirect=...); é validado ao usar.
	redirect?: string
}

const OAuthButton = ({ redirect }: OAuthButtonProps) => {
	const { signInWithGoogle } = useAuth()
	const [pending, setPending] = useState(false)
	const [failed, setFailed] = useState(false)

	const handleClick = async () => {
		setFailed(false)
		setPending(true)
		try {
			// Em caso de sucesso o navegador sai do app rumo ao Google; a sessão
			// só aparece na volta, em /auth/callback.
			await signInWithGoogle(safeRedirectPath(redirect))
		} catch {
			setFailed(true)
		} finally {
			setPending(false)
		}
	}

	return (
		<div className='flex flex-col gap-xs text-center'>
			<Button
				type='button'
				variant='outline'
				disabled={pending}
				onClick={handleClick}
				className='h-10 cursor-pointer'
			>
				<img src={googleG} alt='' aria-hidden='true' className='size-5 mr-xs -translate-y-px' />
				{pending ? 'Abrindo Google...' : 'Continuar com Google'}
			</Button>
			{failed && (
				<p role='alert' className='text-prose text-destructive'>
					Não foi possível entrar com o Google agora. Tente novamente em
					instantes.
				</p>
			)}
		</div>
	)
}

export default OAuthButton
