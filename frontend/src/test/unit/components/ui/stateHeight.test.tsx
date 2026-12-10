import { render } from '@testing-library/react'
import ErrorState from '@/components/ui/ErrorState'
import LoadingState from '@/components/ui/LoadingState'

// `min-h-200` equivale a 50rem = 800px: num celular de 667px de altura o spinner ficava abaixo
// da dobra e a página ganhava scroll. A altura mínima agora é relativa à tela (medida no navegador).
describe.each([
	['ErrorState', () => <ErrorState message='Erro' onRetry={() => {}} />],
	['LoadingState', () => <LoadingState message='Carregando' />],
])('%s height', (_name, ui) => {
	it('should be at most half of the visible screen, not a fixed 800px', () => {
		const { container } = render(ui())
		const root = container.firstElementChild as HTMLElement

		expect(root).toHaveClass('min-h-[50dvh]')
		expect(root.className).not.toContain('min-h-200')
	})
})
