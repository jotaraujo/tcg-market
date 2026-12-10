import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProfileNickname from '@/components/profile/ProfileNickname'
import { NicknameError } from '@/lib/nickname'

const setup = (
	props: Partial<React.ComponentProps<typeof ProfileNickname>> = {},
) => {
	const user = userEvent.setup()
	const onSave = vi.fn().mockResolvedValue(undefined)
	render(<ProfileNickname name='Ana Souza' onSave={onSave} {...props} />)
	return { user, onSave }
}

const openEditor = async (user: ReturnType<typeof userEvent.setup>) => {
	await user.click(screen.getByRole('button', { name: 'Editar nickname' }))
	return screen.getByRole('textbox', { name: 'Nickname' })
}

describe('ProfileNickname', () => {
	it('should show the name as the page title with a pencil to edit it', () => {
		setup()

		expect(
			screen.getByRole('heading', { level: 1, name: 'Ana Souza' }),
		).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'Editar nickname' }),
		).toBeInTheDocument()
	})

	it('should say so when the account has no name', () => {
		setup({ name: null })

		expect(
			screen.getByRole('heading', { level: 1, name: 'Nome não informado' }),
		).toBeInTheDocument()
	})

	it('should show a placeholder, and no pencil, while the name loads', () => {
		const { container } = render(
			<ProfileNickname name={undefined} onSave={vi.fn()} />,
		)

		expect(screen.queryByRole('heading')).not.toBeInTheDocument()
		expect(
			screen.queryByRole('button', { name: 'Editar nickname' }),
		).not.toBeInTheDocument()
		expect(container).not.toBeEmptyDOMElement()
	})

	it('should be read-only, with no pencil, when nobody can save it', () => {
		setup({ onSave: undefined })

		expect(
			screen.queryByRole('button', { name: 'Editar nickname' }),
		).not.toBeInTheDocument()
	})

	it('should open a focused field with the current name', async () => {
		const { user } = setup()

		const input = await openEditor(user)

		expect(input).toHaveValue('Ana Souza')
		expect(input).toHaveFocus()
		expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
	})

	it('should start from an empty field when the account has no name', async () => {
		const { user } = setup({ name: null })

		expect(await openEditor(user)).toHaveValue('')
	})

	it('should save the trimmed-by-the-schema value on Enter, close the field and confirm', async () => {
		const { user, onSave } = setup()
		const input = await openEditor(user)

		await user.clear(input)
		await user.type(input, '  Ana Duelista  {Enter}')

		await waitFor(() => expect(onSave).toHaveBeenCalledWith('Ana Duelista'))
		expect(
			await screen.findByRole('button', { name: 'Editar nickname' }),
		).toBeInTheDocument()
		expect(screen.getByRole('status')).toHaveTextContent('Nickname atualizado.')
	})

	it('should save with the Salvar button too', async () => {
		const { user, onSave } = setup()
		const input = await openEditor(user)

		await user.clear(input)
		await user.type(input, 'Ana')
		await user.click(screen.getByRole('button', { name: 'Salvar' }))

		await waitFor(() => expect(onSave).toHaveBeenCalledWith('Ana'))
	})

	it('should cancel with Escape, save nothing and give the focus back to the pencil', async () => {
		const { user, onSave } = setup()
		const input = await openEditor(user)
		await user.type(input, 'xyz')

		await user.keyboard('{Escape}')

		expect(onSave).not.toHaveBeenCalled()
		const pencil = await screen.findByRole('button', { name: 'Editar nickname' })
		await waitFor(() => expect(pencil).toHaveFocus())
		expect(
			screen.getByRole('heading', { level: 1, name: 'Ana Souza' }),
		).toBeInTheDocument()
	})

	it('should cancel with the Cancelar button', async () => {
		const { user, onSave } = setup()
		await openEditor(user)

		await user.click(screen.getByRole('button', { name: 'Cancelar' }))

		expect(onSave).not.toHaveBeenCalled()
		expect(
			screen.getByRole('heading', { level: 1, name: 'Ana Souza' }),
		).toBeInTheDocument()
	})

	it('should forget the discarded text and start from the current name next time', async () => {
		const { user } = setup()
		const input = await openEditor(user)
		await user.clear(input)
		await user.type(input, 'rascunho')
		await user.keyboard('{Escape}')

		expect(await openEditor(user)).toHaveValue('Ana Souza')
	})

	it.each([
		['empty', '', 'Informe um nickname.'],
		['only spaces', '   ', 'Informe um nickname.'],
		['one letter', 'a', /pelo menos 2/],
		['too long', 'a'.repeat(31), /no máximo 30/],
		['a line break', 'a​b', /invisíveis/],
	])('should refuse %s, say why and not call the server', async (_name, typed, message) => {
		const { user, onSave } = setup()
		const input = await openEditor(user)
		await user.clear(input)
		if (typed) await user.type(input, typed)

		await user.click(screen.getByRole('button', { name: 'Salvar' }))

		const error = await screen.findByText(message)
		expect(input).toHaveAccessibleDescription(error.textContent ?? '')
		expect(input).toBeInvalid()
		expect(onSave).not.toHaveBeenCalled()
	})

	it('should block a second save while the first is in flight', async () => {
		let finish: () => void = () => {}
		const onSave = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve
				}),
		)
		const { user } = setup({ onSave })
		await openEditor(user)

		await user.click(screen.getByRole('button', { name: 'Salvar' }))

		expect(
			await screen.findByRole('button', { name: /salvando/i }),
		).toBeDisabled()
		expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
		finish()
		await screen.findByRole('button', { name: 'Editar nickname' })
		expect(onSave).toHaveBeenCalledTimes(1)
	})

	it.each([
		['NETWORK', /sem conexão/i],
		['SESSION_EXPIRED', /sessão expirou/i],
		['RATE_LIMITED', /muitas tentativas/i],
		['SERVER_ERROR', /servidor falhou/i],
		['INVALID', /servidor recusou/i],
		['SAVE_FAILED', /não foi possível salvar/i],
	] as const)('should keep the field open with what was typed and explain a %s failure', async (code, message) => {
		const onSave = vi.fn().mockRejectedValue(new NicknameError(code))
		const { user } = setup({ onSave })
		const input = await openEditor(user)
		await user.clear(input)
		await user.type(input, 'Ana Duelista')

		await user.click(screen.getByRole('button', { name: 'Salvar' }))

		expect(await screen.findByRole('alert')).toHaveTextContent(message)
		expect(screen.getByRole('textbox', { name: 'Nickname' })).toHaveValue(
			'Ana Duelista',
		)
		expect(screen.queryByText('Nickname atualizado.')).not.toBeInTheDocument()
	})

	it('should let the user retry after a failure', async () => {
		const onSave = vi
			.fn()
			.mockRejectedValueOnce(new NicknameError('NETWORK'))
			.mockResolvedValueOnce(undefined)
		const { user } = setup({ onSave })
		const input = await openEditor(user)
		await user.clear(input)
		await user.type(input, 'Ana')
		await user.click(screen.getByRole('button', { name: 'Salvar' }))
		await screen.findByRole('alert')

		await user.click(screen.getByRole('button', { name: 'Salvar' }))

		await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2))
		expect(
			await screen.findByRole('button', { name: 'Editar nickname' }),
		).toBeInTheDocument()
	})
})
