import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import PageContainer from '@/components/layout/PageContainer'

describe('PageContainer', () => {
	it('should be the wide, centered column by default', () => {
		render(<PageContainer aria-label='Página'>conteúdo</PageContainer>)

		expect(screen.getByRole('region', { name: 'Página' })).toHaveClass(
			'mx-auto',
			'w-full',
			'max-w-288',
		)
	})

	it('should have a medium variant, wider than the narrow one, for the sign-up form', () => {
		render(
			<PageContainer width='medium' aria-label='Cadastro'>
				x
			</PageContainer>,
		)

		expect(screen.getByLabelText('Cadastro')).toHaveClass('max-w-144')
	})

	it('should have a narrow variant for form pages', () => {
		render(
			<PageContainer width='narrow' aria-label='Form'>
				x
			</PageContainer>,
		)

		const section = screen.getByRole('region', { name: 'Form' })
		expect(section).toHaveClass('max-w-104')
		expect(section).not.toHaveClass('max-w-288')
	})

	it('should leave the vertical padding to each page', () => {
		render(
			<PageContainer className='py-xl' aria-label='Página'>
				x
			</PageContainer>,
		)

		const section = screen.getByRole('region', { name: 'Página' })
		expect(section).toHaveClass('py-xl', 'px-md', 'sm:px-lg')
		expect(section.className).not.toMatch(/py-lg/)
	})

	it('should forward the ref to the section', () => {
		const ref = createRef<HTMLElement>()
		render(<PageContainer ref={ref}>x</PageContainer>)

		expect(ref.current?.tagName).toBe('SECTION')
	})
})
