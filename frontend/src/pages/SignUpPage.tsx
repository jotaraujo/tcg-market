import { Link } from '@tanstack/react-router'
import AuthPage from '@/components/auth/AuthPage'
import OAuthButton from '@/components/auth/OAuthButton'
import SignUpForm from '@/components/auth/SignUpForm'

const SignUpPage = () => {
	return (
		<AuthPage width='medium'>
			<header className='flex flex-col gap-xs'>
				<h1 className='text-2xl font-semibold text-ink'>Criar conta</h1>
				<p className='text-prose text-ink-2'>
					Salve suas cartas favoritas e acompanhe os preços de qualquer lugar.
				</p>
			</header>

			<SignUpForm />

			<div className='flex items-center gap-sm text-sm text-ink-2'>
				<span className='h-px flex-1 bg-border' />
				ou
				<span className='h-px flex-1 bg-border' />
			</div>

			<OAuthButton />

			<p className='text-prose text-ink-2'>
				Já tem conta?{' '}
				<Link to='/login' className='text-ink underline'>
					Entrar
				</Link>
			</p>
		</AuthPage>
	)
}

export default SignUpPage
