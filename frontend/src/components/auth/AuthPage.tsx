import type { ReactNode } from 'react'
import PageContainer from '@/components/layout/PageContainer'

// Moldura das páginas de formulário (login, cadastro, confirmar e-mail): o mesmo painel
// (`bg-panel` + borda + `rounded-card`) do perfil, em coluna estreita e centralizada na vertical
// (`my-auto` dentro do miolo flex do layout raiz), em vez de um formulário solto no topo da tela.
const AuthPage = ({ children }: { children: ReactNode }) => (
	<PageContainer width='narrow' className='my-auto py-xl'>
		<div className='flex flex-col gap-lg rounded-card border border-rule bg-panel p-lg'>
			{children}
		</div>
	</PageContainer>
)

export default AuthPage
