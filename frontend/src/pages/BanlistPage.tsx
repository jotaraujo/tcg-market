import { useState } from 'react'
import BanFormatToggle from '@/components/banlist/BanFormatToggle'
import BanlistGrid from '@/components/banlist/BanlistGrid'
import FilterBar from '@/components/filters/FilterBar'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import {
	BAN_SORT_OPTIONS,
	BAN_STATUS_OPTIONS,
	type BanFormat,
	type BanSort,
	isBanSort,
	isBanStatus,
} from '@/lib/banlist'
import type { BanStatus } from '@/types/card'
import type { SelectableFilters } from '@/types/filters'

interface BanlistPageProps {
	// Formato escolhido (vem da URL: /banlist?format=ocg)
	format: BanFormat
	onChangeFormat: (format: BanFormat) => void
}

const BanlistPage = ({ format, onChangeFormat }: BanlistPageProps) => {
	const { term } = useSearchTerm()
	// Mesmos filtros do Marketplace; trocar o formato não os apaga.
	const [filters, setFilters] = useState<SelectableFilters>({})
	// Estes dois a API não entende: a página os aplica sobre a lista inteira.
	const [status, setStatus] = useState<BanStatus | undefined>()
	const [banSort, setBanSort] = useState<BanSort | undefined>()

	return (
		<section className='flex flex-col gap-lg w-full p-lg'>
			<h1 className='font-display text-2xl font-semibold tracking-tight text-ink'>
				Banlist
			</h1>
			<BanFormatToggle format={format} onChange={onChangeFormat} />
			<FilterBar
				filters={filters}
				onChange={setFilters}
				extraFilter={{
					label: 'Status',
					emptyLabel: 'Todos os status',
					options: BAN_STATUS_OPTIONS,
					value: status ?? '',
					onChange: (value) =>
						setStatus(isBanStatus(value) ? value : undefined),
				}}
				extraSort={{
					options: BAN_SORT_OPTIONS,
					value: banSort ?? '',
					onChange: (value) => setBanSort(isBanSort(value) ? value : undefined),
				}}
			/>
			<div className='flex flex-1 min-h-0 overflow-hidden'>
				<BanlistGrid
					format={format}
					filters={{ ...filters, fname: term || undefined }}
					status={status}
					sort={banSort}
				/>
			</div>
		</section>
	)
}

export default BanlistPage
