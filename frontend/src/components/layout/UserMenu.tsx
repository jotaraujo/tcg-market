import { Button } from '../ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import AccountMenuItems from './AccountMenuItems'
import { MENU_CONTENT_CLASS, MENU_SIDE_OFFSET } from './menuStyles'
import UserAvatar from './UserAvatar'

const UserMenu = () => (
	<DropdownMenu>
		<DropdownMenuTrigger asChild>
			<Button
				variant='ghost'
				aria-label='Abrir menu da conta'
				className='size-11 rounded-pill p-0 hover:bg-transparent cursor-pointer'
			>
				<UserAvatar className='size-9 border border-primary-hover shadow-glow-brand' />
			</Button>
		</DropdownMenuTrigger>

		<DropdownMenuContent
			align='end'
			sideOffset={MENU_SIDE_OFFSET}
			className={MENU_CONTENT_CLASS}
		>
			<AccountMenuItems />
		</DropdownMenuContent>
	</DropdownMenu>
)

export default UserMenu
