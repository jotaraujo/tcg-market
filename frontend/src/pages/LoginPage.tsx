import { Link } from '@tanstack/react-router'
import AuthPage from '@/components/auth/AuthPage'
import LoginForm from '@/components/auth/LoginForm'
import OAuthButton from '@/components/auth/OAuthButton'

interface LoginPageProps {
	redirect?: string
}

const LoginPage = ({ redirect }: LoginPageProps) => {
	return (
		<AuthPage>
			<header className='flex flex-col gap-xs'>
				<h1 className='text-2xl font-semibold text-ink'>Entrar</h1>
				<p className='text-prose text-ink-2'>
					Acesse sua conta para ver e salvar suas cartas favoritas.
				</p>
			</header>

			<LoginForm redirect={redirect} />

			<div className='flex items-center gap-sm text-sm text-ink-2'>
				<span className='h-px flex-1 bg-border' />
				ou
				<span className='h-px flex-1 bg-border' />
			</div>

			<OAuthButton redirect={redirect} />

			<p className='text-prose text-ink-2'>
				Não tem conta?{' '}
				<Link to='/signup' className='text-ink underline'>
					Criar Conta
				</Link>
			</p>
		</AuthPage>
	)
}

export default LoginPage
