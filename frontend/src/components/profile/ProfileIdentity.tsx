import { BadgeCheck, Camera, Loader2, LogOut } from 'lucide-react'
import { type ChangeEvent, type ReactNode, useRef } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import Skeleton from '@/components/ui/Skeleton'
import type { AvatarErrorCode } from '@/lib/avatarUpload'
import {
	formatMemberSince,
	getInitials,
	PROVIDER_LABELS,
} from '@/lib/profileFormat'
import type { AuthUser } from '@/types/auth'

interface ProfileIdentityProps {
	user: AuthUser
	/** Nome do perfil: `undefined` enquanto carrega, `null` se a conta não tem nome. */
	name: string | null | undefined
	onSignOut: () => void
	signingOut: boolean
	signOutFailed: boolean
	/** Foto já resolvida (enviada > Google); `null` mostra as iniciais. */
	avatarUrl: string | null
	/** Recebe o arquivo escolhido; validar e enviar é com quem chama. */
	onAvatarSelect: (file: File) => void
	avatarUploading: boolean
	avatarError: AvatarErrorCode | null
	avatarUpdated: boolean
	/** Avisos que pertencem ao cartão (ex.: falha ao carregar o perfil). */
	children?: ReactNode
}

const AVATAR_ERROR_MESSAGES: Record<AvatarErrorCode, string> = {
	INVALID_TYPE: 'Use uma imagem JPG ou PNG.',
	TOO_LARGE: 'A imagem pode ter no máximo 8 MB.',
	CROP_FAILED: 'Não foi possível processar a imagem. Tente outra foto.',
	NETWORK:
		'Sem conexão com o servidor. Verifique a internet e tente novamente.',
	SESSION_EXPIRED: 'Sua sessão expirou. Entre de novo para trocar a foto.',
	FORBIDDEN:
		'Sem permissão para enviar esta foto. Saia, entre de novo e tente outra vez.',
	STORAGE_UNAVAILABLE:
		'O armazenamento de fotos não está disponível no momento.',
	RATE_LIMITED:
		'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.',
	SERVER_ERROR:
		'O servidor falhou ao processar a foto. Tente novamente em instantes.',
	UPLOAD_FAILED: 'Não foi possível enviar a foto. Tente novamente.',
	SAVE_FAILED: 'Não foi possível salvar a foto. Tente novamente.',
}

const chipClass =
	'inline-flex items-center gap-2xs rounded-pill bg-paper-3 px-sm py-2xs text-sm text-ink-2'

const ProfileIdentity = ({
	user,
	name,
	onSignOut,
	signingOut,
	signOutFailed,
	avatarUrl,
	onAvatarSelect,
	avatarUploading,
	avatarError,
	avatarUpdated,
	children,
}: ProfileIdentityProps) => {
	const fileInput = useRef<HTMLInputElement>(null)
	const provider = user.provider ? PROVIDER_LABELS[user.provider] : null
	const memberSince = formatMemberSince(user.createdAt)
	const hasBadges = user.emailVerified === true || provider !== null

	const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0]
		// Limpa a seleção: escolher o MESMO arquivo de novo (ex.: depois de um erro) só
		// dispara `change` se o valor anterior tiver sido apagado.
		event.target.value = ''
		if (file) onAvatarSelect(file)
	}

	return (
		<div className='flex flex-col gap-md rounded-card border border-rule bg-panel p-lg'>
			<div className='flex items-center gap-md lg:flex-col lg:items-start'>
				{/* O círculo inteiro é o botão. Mouse: a câmera aparece no hover. Toque: não há hover,
				    então a câmera fica sempre visível no cantinho (pointer-coarse). */}
				<button
					type='button'
					aria-label='Alterar foto de perfil'
					aria-busy={avatarUploading}
					disabled={avatarUploading}
					onClick={() => fileInput.current?.click()}
					className='group/photo relative shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-progress'
				>
					<Avatar className='size-20 border border-primary-hover shadow-glow-brand'>
						{/* no-referrer: o host da foto (Google) não precisa saber de que página ela foi pedida. */}
						<AvatarImage
							src={avatarUrl ?? undefined}
							alt=''
							referrerPolicy='no-referrer'
						/>
						<AvatarFallback className='bg-transparent text-lg font-semibold text-ink'>
							{/* Sem nome ainda: sem iniciais, para não trocarem de letra quando o nome chegar. */}
							{name === undefined ? '' : getInitials(name ?? user.email)}
						</AvatarFallback>
					</Avatar>
					<span
						aria-hidden='true'
						className={`absolute inset-0 z-10 grid place-items-center rounded-full bg-paper/70 text-ink transition-opacity duration-(--dur-short) group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100 ${avatarUploading ? 'opacity-100' : 'opacity-0'}`}
					>
						{avatarUploading ? (
							<Loader2 className='size-6 animate-spin' />
						) : (
							<Camera className='size-6' />
						)}
					</span>
					<span
						aria-hidden='true'
						className='absolute right-0 bottom-0 z-10 hidden size-7 place-items-center rounded-full border border-rule bg-panel-surface text-ink pointer-coarse:grid'
					>
						<Camera className='size-4' />
					</span>
				</button>
				<input
					ref={fileInput}
					type='file'
					accept='image/jpeg,image/png'
					onChange={handleFileChange}
					className='sr-only'
					tabIndex={-1}
					aria-hidden='true'
				/>

				<div className='flex min-w-0 flex-col gap-2xs'>
					{name === undefined ? (
						<Skeleton className='h-8 w-48' />
					) : (
						<h1 className='wrap-break-word text-xl font-semibold text-ink'>
							{name ?? 'Nome não informado'}
						</h1>
					)}
					<p className='truncate text-sm text-ink-2'>{user.email}</p>
				</div>
			</div>

			{avatarError && (
				<p role='alert' className='text-prose text-destructive'>
					{AVATAR_ERROR_MESSAGES[avatarError]}
				</p>
			)}
			{avatarUploading && (
				<p role='status' className='text-prose text-ink-2'>
					Enviando foto…
				</p>
			)}
			{avatarUpdated && !avatarUploading && !avatarError && (
				<p role='status' className='text-prose text-success'>
					Foto atualizada.
				</p>
			)}

			{children}

			{hasBadges && (
				<ul className='flex flex-wrap items-center gap-xs'>
					{user.emailVerified === true && (
						<li className={chipClass}>
							<BadgeCheck className='size-4 text-success' aria-hidden='true' />
							E-mail verificado
						</li>
					)}
					{provider && <li className={chipClass}>{provider}</li>}
				</ul>
			)}

			{memberSince && (
				<p className='text-sm text-ink-2'>Membro desde {memberSince}</p>
			)}

			<div className='flex flex-col gap-sm border-t border-rule pt-md'>
				<Button
					variant='outline'
					disabled={signingOut}
					onClick={onSignOut}
					className='gap-sm cursor-pointer'
				>
					<LogOut className='size-4' aria-hidden='true' />
					Sair
				</Button>
				{signOutFailed && (
					<p role='alert' className='text-prose text-destructive'>
						Não foi possível sair agora. Tente novamente.
					</p>
				)}
			</div>
		</div>
	)
}

export default ProfileIdentity
