import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Pencil } from 'lucide-react'
import { type KeyboardEvent, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Skeleton from '@/components/ui/Skeleton'
import { NicknameError, type NicknameErrorCode } from '@/lib/nickname'
import {
	NICKNAME_MAX,
	type NicknameForm,
	nicknameFormSchema,
} from '@/lib/validations/nicknameSchema'

interface ProfileNicknameProps {
	/** `undefined` enquanto carrega, `null` se a conta não tem nome. */
	name: string | null | undefined
	/** Grava o apelido; rejeita com `NicknameError` (a mensagem é escolhida pelo `code`). */
	onSave?: (nickname: string) => Promise<void>
}

const SAVE_ERROR_MESSAGES: Record<NicknameErrorCode, string> = {
	INVALID: 'O servidor recusou esse nickname. Use de 2 a 30 caracteres.',
	NETWORK:
		'Sem conexão com o servidor. Verifique a internet e tente novamente.',
	SESSION_EXPIRED: 'Sua sessão expirou. Entre de novo para trocar o nickname.',
	RATE_LIMITED:
		'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.',
	SERVER_ERROR:
		'O servidor falhou ao salvar o nickname. Tente novamente em instantes.',
	SAVE_FAILED: 'Não foi possível salvar o nickname. Tente novamente.',
}

// Título do perfil (o nome/apelido) com o lápis que o transforma num campo. Enter salva, Esc cancela
// e o foco volta ao lápis, para quem usa o teclado não se perder.
const ProfileNickname = ({ name, onSave }: ProfileNicknameProps) => {
	const [editing, setEditing] = useState(false)
	const [saved, setSaved] = useState(false)
	const [saveError, setSaveError] = useState<NicknameErrorCode | null>(null)
	const pencil = useRef<HTMLButtonElement>(null)

	const {
		register,
		handleSubmit,
		reset,
		formState: { errors, isSubmitting },
	} = useForm<NicknameForm>({
		resolver: zodResolver(nicknameFormSchema),
		defaultValues: { nickname: name ?? '' },
	})

	if (name === undefined) return <Skeleton className='h-8 w-48' />

	const open = () => {
		reset({ nickname: name ?? '' })
		setSaveError(null)
		setSaved(false)
		setEditing(true)
	}

	const close = () => {
		setEditing(false)
		setSaveError(null)
		// O campo some; sem isso o foco cairia no <body>.
		queueMicrotask(() => pencil.current?.focus())
	}

	const submit = handleSubmit(async ({ nickname }) => {
		if (!onSave) return
		setSaveError(null)
		try {
			await onSave(nickname)
		} catch (error) {
			setSaveError(error instanceof NicknameError ? error.code : 'SAVE_FAILED')
			return
		}
		setSaved(true)
		close()
	})

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === 'Escape') {
			event.preventDefault()
			close()
		}
	}

	if (!editing) {
		return (
			<div className='flex flex-col gap-2xs'>
				<div className='flex items-start gap-xs'>
					<h1 className='min-w-0 wrap-break-word text-xl font-semibold text-ink'>
						{name ?? 'Nome não informado'}
					</h1>
					{onSave && (
						// Caixa com a tipografia do título e um caractere invisível: ela tem a altura de UMA linha
						// dele, e o lápis fica centrado nessa linha. Com um nome de várias linhas, o lápis
						// acompanha a primeira em vez de flutuar no meio do bloco.
						<span className='flex shrink-0 items-center font-display text-xl font-semibold'>
							<span aria-hidden='true'>{'​'}</span>
							<Button
								ref={pencil}
								type='button'
								variant='ghost'
								size='icon'
								aria-label='Editar nickname'
								onClick={open}
								className='size-9 cursor-pointer text-ink-2 hover:text-ink'
							>
								<Pencil className='size-4' aria-hidden='true' />
							</Button>
						</span>
					)}
				</div>
				{saved && (
					<p role='status' className='text-prose text-success'>
						Nickname atualizado.
					</p>
				)}
			</div>
		)
	}

	const fieldError = errors.nickname?.message

	return (
		<form onSubmit={submit} noValidate className='flex flex-col gap-xs'>
			<label htmlFor='nickname' className='text-sm font-medium text-ink'>
				Nickname
			</label>
			<Input
				id='nickname'
				autoFocus
				autoComplete='nickname'
				maxLength={NICKNAME_MAX * 2}
				aria-invalid={fieldError ? true : undefined}
				aria-describedby={fieldError ? 'nickname-error' : undefined}
				className='h-10'
				onKeyDown={handleKeyDown}
				{...register('nickname')}
			/>
			{fieldError && (
				<p id='nickname-error' className='text-prose text-destructive'>
					{fieldError}
				</p>
			)}
			{saveError && (
				<p role='alert' className='text-prose text-destructive'>
					{SAVE_ERROR_MESSAGES[saveError]}
				</p>
			)}
			<div className='flex gap-xs'>
				<Button
					type='submit'
					disabled={isSubmitting}
					className='h-10 cursor-pointer'
				>
					{isSubmitting ? (
						<>
							<Loader2 className='size-4 animate-spin' aria-hidden='true' />
							Salvando…
						</>
					) : (
						'Salvar'
					)}
				</Button>
				<Button
					type='button'
					variant='ghost'
					disabled={isSubmitting}
					onClick={close}
					className='h-10 cursor-pointer'
				>
					Cancelar
				</Button>
			</div>
		</form>
	)
}

export default ProfileNickname
