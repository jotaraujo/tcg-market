import {
	ArrowDownUp,
	ArrowUpDown,
	ChevronDown,
	type LucideIcon,
	X,
} from 'lucide-react'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectSeparator,
	SelectTrigger,
} from '@/components/ui/select'
import {
	clearFilters,
	countActiveFilters,
	isSpellOrTrap,
	raceOptionsFor,
	setFilter,
	setSortOrder,
} from '@/lib/filterRules'
import {
	DEFAULT_SORT_ORDER,
	flipSortOrder,
	SORT_ORDER_LABELS,
} from '@/lib/sortOrder'
import { cn } from '@/lib/utils'
import { CARD_TYPES } from '@/types/card'
import {
	ATTRIBUTE_OPTIONS,
	LEVEL_OPTIONS,
	type SelectableFilters,
	SORT_OPTIONS,
	type SortOrder,
} from '@/types/filters'

// Ordenações que a API não oferece e que a página aplica por conta própria (ex.: por
// nível de banimento). Convivem com as normais no mesmo dropdown, uma de cada vez, e
// também têm direção: o botão colado na pílula a inverte.
export interface ExtraSort {
	options: { value: string; label: string }[]
	// '' = nenhuma das extras está ativa
	value: string
	onChange: (value: string) => void
	order: SortOrder
	onOrderChange: (order: SortOrder) => void
	// Texto de cada direção no botão ("Mais restritas")
	orderLabels: Record<SortOrder, string>
}

// Um filtro a mais que a página aplica por conta própria (ex.: status na banlist), com a
// mesma cara das outras pílulas. Entra em "Limpar filtros".
export interface ExtraFilter {
	label: string
	emptyLabel: string
	options: { value: string; label: string }[]
	// '' = sem filtro
	value: string
	onChange: (value: string) => void
}

interface FilterBarProps {
	filters: SelectableFilters
	onChange: (filters: SelectableFilters) => void
	extraSort?: ExtraSort
	extraFilter?: ExtraFilter
}

interface FilterPillProps {
	// Nome acessível do select ("Tipo", "Ordenar por")
	label: string
	// Texto curto mostrado na pílula; padrão: o próprio label
	text?: string
	value: string
	// Texto do valor escolhido na pílula; padrão: o próprio value
	valueLabel?: string
	onChange: (value: string) => void
	// Remove só este filtro. Sem ele (ordenação) a pílula não ganha o "×".
	onClear?: () => void
	// Texto da opção "sem filtro" dentro da lista ("Todos os tipos", "Padrão")
	emptyLabel: string
	// Ícone mostrado quando não há valor ativo (padrão: seta de seleção)
	icon?: LucideIcon
	className?: string
	// Controle colado depois do select, dentro da mesma pílula (ex.: a direção da ordenação)
	trailing?: React.ReactNode
	// <SelectItem>/<SelectGroup> com as opções reais
	children: React.ReactNode
}

// O Radix Select não aceita value="" num item, então "sem filtro" usa um
// valor reservado que só existe aqui dentro: para fora, continua sendo ''.
const ALL = '__all__'

// A pílula é só a pele: o Select do Radix cuida do teclado, do foco e da
// acessibilidade, e o texto visível é livre (ex.: "Tipo: Effect Monster").
const FilterPill = ({
	label,
	text = label,
	value,
	valueLabel = value,
	onChange,
	onClear,
	emptyLabel,
	icon: Icon = ChevronDown,
	className,
	trailing,
	children,
}: FilterPillProps) => {
	const hasValue = value !== ''
	// Só filtros ficam "acesos"; a ordenação não restringe os resultados.
	const isActive = hasValue && onClear !== undefined

	return (
		<Select
			value={hasValue ? value : ALL}
			onValueChange={(next) => onChange(next === ALL ? '' : next)}
		>
			<div
				className={cn(
					'inline-flex h-11 shrink-0 items-center rounded-pill border text-sm text-ink transition-[background-color,border-color] duration-(--dur-short) hover:bg-paper-3 has-[[role=combobox]:focus-visible]:outline-2 has-[[role=combobox]:focus-visible]:outline-offset-2 has-[[role=combobox]:focus-visible]:outline-focus has-[[role=combobox][data-state=open]]:bg-paper-3 md:h-10',
					isActive
						? 'border-primary bg-primary/15 pr-2xs'
						: 'border-rule bg-paper-2',
					className,
				)}
			>
				<SelectTrigger
					aria-label={label}
					className={cn(
						'flex h-full min-w-0 cursor-pointer items-center gap-xs rounded-pill pl-sm outline-hidden',
						isActive || trailing ? 'pr-xs' : 'pr-sm',
					)}
				>
					<span className='max-w-48 truncate'>
						{hasValue ? (
							<>
								<span className='text-ink-2'>{text}:</span>{' '}
								<span className={isActive ? 'font-medium' : undefined}>
									{valueLabel}
								</span>
							</>
						) : (
							text
						)}
					</span>
					{!isActive && !trailing && (
						<Icon aria-hidden='true' className='size-4 shrink-0 text-ink-2' />
					)}
				</SelectTrigger>

				{trailing}

				{isActive && (
					<button
						type='button'
						aria-label={`Remover filtro ${label}`}
						onClick={onClear}
						className='grid size-8 shrink-0 place-items-center rounded-pill text-ink-2 transition-colors duration-(--dur-short) hover:bg-paper-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus'
					>
						<X aria-hidden='true' className='size-4' />
					</button>
				)}
			</div>

			<SelectContent aria-label={label}>
				<SelectItem value={ALL}>{emptyLabel}</SelectItem>
				{children}
			</SelectContent>
		</Select>
	)
}

interface FilterPillsProps {
	filters: SelectableFilters
	onChange: (filters: SelectableFilters) => void
	extraFilter?: ExtraFilter
}

// As pílulas de filtro (e o "Limpar filtros"), sem contêiner: quem usa decide onde ficam.
export const FilterPills = ({
	filters,
	onChange,
	extraFilter,
}: FilterPillsProps) => {
	const hasActiveFilter =
		countActiveFilters(filters) > 0 || Boolean(extraFilter?.value)
	// Spell e Trap não têm atributo nem nível: em vez de desabilitar sem
	// explicação, as pílulas somem (a API devolveria "nenhuma carta" de qualquer jeito).
	const hasMonsterFields = !isSpellOrTrap(filters.type)

	const change = (key: keyof SelectableFilters) => (value: string) =>
		onChange(setFilter(filters, key, value))
	const remove = (key: keyof SelectableFilters) => () =>
		onChange(setFilter(filters, key, ''))

	return (
		<>
			<FilterPill
				label='Tipo'
				value={filters.type ?? ''}
				onChange={change('type')}
				onClear={remove('type')}
				emptyLabel='Todos os tipos'
			>
				<SelectSeparator />
				<SelectGroup>
					<SelectLabel>Main Deck</SelectLabel>
					{CARD_TYPES.mainDeck.map((type) => (
						<SelectItem key={type} value={type}>
							{type}
						</SelectItem>
					))}
				</SelectGroup>
				<SelectSeparator />
				<SelectGroup>
					<SelectLabel>Extra Deck</SelectLabel>
					{CARD_TYPES.extraDeck.map((type) => (
						<SelectItem key={type} value={type}>
							{type}
						</SelectItem>
					))}
				</SelectGroup>
				<SelectSeparator />
				<SelectGroup>
					<SelectLabel>Outros</SelectLabel>
					{CARD_TYPES.otherTypes.map((type) => (
						<SelectItem key={type} value={type}>
							{type}
						</SelectItem>
					))}
				</SelectGroup>
			</FilterPill>

			{hasMonsterFields && (
				<FilterPill
					label='Atributo'
					value={filters.attribute ?? ''}
					onChange={change('attribute')}
					onClear={remove('attribute')}
					emptyLabel='Todos os atributos'
				>
					{ATTRIBUTE_OPTIONS.map((attribute) => (
						<SelectItem key={attribute} value={attribute}>
							{attribute}
						</SelectItem>
					))}
				</FilterPill>
			)}

			<FilterPill
				label='Raça'
				value={filters.race ?? ''}
				onChange={change('race')}
				onClear={remove('race')}
				emptyLabel='Todas as raças'
			>
				{raceOptionsFor(filters.type).map((race) => (
					<SelectItem key={race} value={race}>
						{race}
					</SelectItem>
				))}
			</FilterPill>

			{hasMonsterFields && (
				<FilterPill
					label='Nível'
					value={filters.level === undefined ? '' : String(filters.level)}
					onChange={change('level')}
					onClear={remove('level')}
					emptyLabel='Todos os níveis'
				>
					{LEVEL_OPTIONS.map((level) => (
						<SelectItem key={level} value={String(level)}>
							{level}
						</SelectItem>
					))}
				</FilterPill>
			)}

			{extraFilter && (
				<FilterPill
					label={extraFilter.label}
					value={extraFilter.value}
					valueLabel={
						extraFilter.options.find(
							(option) => option.value === extraFilter.value,
						)?.label
					}
					onChange={extraFilter.onChange}
					onClear={() => extraFilter.onChange('')}
					emptyLabel={extraFilter.emptyLabel}
				>
					{extraFilter.options.map(({ value, label }) => (
						<SelectItem key={value} value={value}>
							{label}
						</SelectItem>
					))}
				</FilterPill>
			)}

			{/* Fica logo depois das pílulas: ao aparecer, nada muda de lugar */}
			{hasActiveFilter && (
				<button
					type='button'
					onClick={() => {
						onChange(clearFilters(filters))
						extraFilter?.onChange('')
					}}
					className='inline-flex h-11 shrink-0 items-center gap-2xs whitespace-nowrap rounded-pill px-sm text-sm text-ink-2 transition-colors duration-(--dur-short) hover:bg-paper-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus md:h-10'
				>
					<X aria-hidden='true' className='size-4' />
					Limpar filtros
				</button>
			)}
		</>
	)
}

interface SortPillProps {
	filters: SelectableFilters
	onChange: (filters: SelectableFilters) => void
	extraSort?: ExtraSort
	className?: string
}

// A pílula de ordenação (campo + botão de direção), também sem contêiner.
export const SortPill = ({
	filters,
	onChange,
	extraSort,
	className,
}: SortPillProps) => {
	// Só uma ordenação vale por vez: escolher uma extra limpa a normal e vice-versa.
	const activeExtra = extraSort?.options.find(
		(option) => option.value === extraSort.value,
	)
	const changeSort = (next: string) => {
		if (extraSort?.options.some((option) => option.value === next)) {
			extraSort.onChange(next)
			if (filters.sort !== undefined) onChange(setFilter(filters, 'sort', ''))
			return
		}
		if (extraSort?.value) extraSort.onChange('')
		onChange(setFilter(filters, 'sort', next))
	}

	// Direção da ordenação que vale agora (a extra ou a normal) e como invertê-la.
	// Sem campo escolhido ("Padrão") não há direção, então não há botão.
	const sortDirection = (() => {
		if (extraSort && activeExtra) {
			return {
				label: extraSort.orderLabels[extraSort.order],
				flip: () => extraSort.onOrderChange(flipSortOrder(extraSort.order)),
			}
		}
		if (filters.sort) {
			const order = filters.sortorder ?? DEFAULT_SORT_ORDER[filters.sort]
			return {
				label: SORT_ORDER_LABELS[filters.sort][order],
				flip: () => onChange(setSortOrder(filters, flipSortOrder(order))),
			}
		}
		return undefined
	})()

	return (
		<FilterPill
			label='Ordenar por'
			text='Ordenar'
			value={activeExtra?.value ?? filters.sort ?? ''}
			valueLabel={
				activeExtra
					? activeExtra.label
					: SORT_OPTIONS.find(({ value }) => value === filters.sort)?.label
			}
			onChange={changeSort}
			emptyLabel='Padrão'
			icon={ArrowUpDown}
			className={className}
			trailing={
				sortDirection && (
					<button
						type='button'
						aria-label={`Inverter a ordem (${sortDirection.label})`}
						onClick={sortDirection.flip}
						className='inline-flex h-full shrink-0 cursor-pointer items-center gap-2xs rounded-r-pill border-l border-rule pr-sm pl-xs text-ink-2 transition-[color,scale] duration-(--dur-short) hover:text-ink focus-visible:outline-2 focus-visible:outline-focus active:scale-[0.96]'
					>
						<ArrowDownUp aria-hidden='true' className='size-4' />
						<span className='whitespace-nowrap'>{sortDirection.label}</span>
					</button>
				)
			}
		>
			{SORT_OPTIONS.map(({ value, label }) => (
				<SelectItem key={value} value={value}>
					{label}
				</SelectItem>
			))}
			{extraSort?.options.map(({ value, label }) => (
				<SelectItem key={value} value={value}>
					{label}
				</SelectItem>
			))}
		</FilterPill>
	)
}

const FilterBar = ({
	filters,
	onChange,
	extraSort,
	extraFilter,
}: FilterBarProps) => (
	// Uma linha só. No celular ela rola na horizontal: o padding dá espaço para o
	// anel de foco não ser cortado pelo overflow e o fade da ponta direita avisa
	// que há mais pílulas (a ordenação é a última).
	<div
		role='group'
		aria-label='Filtros e ordenação'
		className='scrollbar-hide scroll-fade-x -mx-1 -my-1 flex items-center gap-xs overflow-x-auto p-1 pr-lg md:flex-wrap md:overflow-visible md:pr-1'
	>
		<FilterPills
			filters={filters}
			onChange={onChange}
			extraFilter={extraFilter}
		/>
		{/* Ordenar é outro conceito: fica separado, à direita, sem destaque */}
		<SortPill
			filters={filters}
			onChange={onChange}
			extraSort={extraSort}
			className='md:ml-auto'
		/>
	</div>
)

export default FilterBar
