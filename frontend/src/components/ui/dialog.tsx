import { Dialog as DialogPrimitive } from 'radix-ui'
import type * as React from 'react'
import { cn } from '@/lib/utils'

// Diálogo do Radix com a mesma casca visual dos menus (superfície, borda, raio e sombra
// vêm dos tokens). O Radix cuida de foco preso, Esc, `aria-modal` e devolver o foco ao gatilho.
const Dialog = DialogPrimitive.Root

function DialogContent({
	className,
	children,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
	return (
		<DialogPrimitive.Portal>
			<DialogPrimitive.Overlay className='dialog-overlay fixed inset-0 z-50 bg-paper/80' />
			<DialogPrimitive.Content
				data-slot='dialog-content'
				className={cn(
					'dialog-pop fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-112 -translate-x-1/2 -translate-y-1/2 gap-md rounded-card border border-rule bg-popover p-lg text-popover-foreground shadow-menu outline-hidden',
					className,
				)}
				{...props}
			>
				{children}
			</DialogPrimitive.Content>
		</DialogPrimitive.Portal>
	)
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return <div className={cn('flex flex-col gap-2xs', className)} {...props} />
}

function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-col-reverse gap-sm sm:flex-row sm:justify-end',
				className,
			)}
			{...props}
		/>
	)
}

function DialogTitle({
	className,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
	return (
		<DialogPrimitive.Title
			className={cn('text-lg font-semibold text-ink', className)}
			{...props}
		/>
	)
}

function DialogDescription({
	className,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
	return (
		<DialogPrimitive.Description
			className={cn('text-sm text-ink-2', className)}
			{...props}
		/>
	)
}

export {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
}
