<script lang="ts">
	import { money, shortDateTime, redactPhone } from '#lib/format';
	import { bankByCode } from '#lib/banks';
	import Icon from '#lib/components/Icon.svelte';
	import EmptyArt from '#lib/components/EmptyArt.svelte';

	export interface PayoutHistoryItem {
		id: string;
		amount: number;
		net: number;
		status: string;
		destination: string;
		createdAt: number;
		bankCode: string;
		payoutName?: string | null;
	}

	let {
		history,
		emptyText = 'No payouts yet. Request one once you have at least ₱100 commission.'
	}: { history: PayoutHistoryItem[]; emptyText?: string } = $props();

	const stages = [
		{ key: 'REQUESTED', label: 'Requested', icon: 'clock' },
		{ key: 'PROCESSING', label: 'Processing', icon: 'refresh' },
		{ key: 'SENT', label: 'Sent', icon: 'check' }
	] as const;

	const badgeTone: Record<string, string> = {
		REQUESTED: 'bg-honey-100 text-honey-600 ring-honey-300/70',
		PROCESSING: 'bg-lime-200 text-forest-700 ring-lime-500/40',
		SENT: 'bg-forest-100 text-forest-700 ring-forest-200',
		REJECTED: 'bg-coral-100 text-coral-600 ring-coral-300/60',
		CANCELLED: 'bg-tray text-ink-500 ring-line-strong'
	};

	function stageIndex(status: string): number {
		return stages.findIndex((stage) => stage.key === status);
	}

	const sentRows = $derived(history.filter((row) => row.status === 'SENT'));
	const sentTotal = $derived(sentRows.reduce((sum, row) => sum + row.amount, 0));
	const sentNet = $derived(sentRows.reduce((sum, row) => sum + row.net, 0));
	const openCount = $derived(
		history.filter((row) => row.status === 'REQUESTED' || row.status === 'PROCESSING').length
	);
</script>

<section class="enter panel overflow-hidden">
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5">
		<h2 class="flex items-center gap-2 text-base">
			<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
				<Icon name="inbox" size={15} />
			</span>
			Payout history
		</h2>
		<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">
			{history.length} {history.length === 1 ? 'payout' : 'payouts'}
		</span>
	</div>

	{#if history.length === 0}
		<div class="flex items-center gap-3 px-4 py-5">
			<EmptyArt scene="payouts" size={48} class="shrink-0" />
			<p class="text-sm text-ink-500">{emptyText}</p>
		</div>
	{:else}
		<div class="grid grid-cols-3 gap-px border-b border-line bg-line/60">
			<div class="bg-card px-4 py-3">
				<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Total sent</p>
				<p class="num mt-1 text-lg font-semibold text-ink-900 sm:text-xl">{money(sentTotal)}</p>
				<p class="num text-[11px] text-ink-400">{money(sentNet)} received after fees</p>
			</div>
			<div class="bg-card px-4 py-3">
				<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">In progress</p>
				<p class="num mt-1 text-lg font-semibold text-honey-600 sm:text-xl">{openCount}</p>
				<p class="text-[11px] text-ink-400">Awaiting release</p>
			</div>
			<div class="bg-card px-4 py-3">
				<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">All payouts</p>
				<p class="num mt-1 text-lg font-semibold text-ink-900 sm:text-xl">{history.length}</p>
				<p class="text-[11px] text-ink-400">Since your first cash-out</p>
			</div>
		</div>

		<ul class="stagger divide-y divide-line">
			{#each history as row (row.id)}
				{@const rowBank = bankByCode(row.bankCode)}
				{@const fee = Math.max(0, row.amount - row.net)}
				{@const idx = stageIndex(row.status)}
				<li class="p-4 sm:px-5 sm:py-4">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="flex min-w-0 items-start gap-3">
							{#if rowBank}
								<span class="grid h-11 w-16 shrink-0 place-items-center overflow-hidden rounded-xl p-1.5 {rowBank.tileClass}">
									<img src={rowBank.icon} alt="{rowBank.label} logo" class="h-full w-full object-contain" />
								</span>
							{:else}
								<span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-tray text-ink-500 ring-1 ring-line">
									<Icon name="bank" size={18} />
								</span>
							{/if}
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-2">
									<span class="text-sm font-bold text-ink-900">{rowBank?.label ?? 'Payout'}</span>
									<span class="num rounded-md bg-tray px-1.5 py-0.5 text-xs font-medium text-ink-600 ring-1 ring-line">
										{redactPhone(row.destination)}
									</span>
								</div>
								{#if row.payoutName}
									<p class="mt-0.5 truncate text-xs text-ink-500">{row.payoutName}</p>
								{/if}
								<p class="num mt-1 text-[11px] text-ink-400">{shortDateTime(row.createdAt)}</p>
							</div>
						</div>

						<div class="shrink-0 text-right">
							<div class="flex items-center justify-end gap-2">
								<span class="num text-lg font-semibold text-ink-900">{money(row.amount)}</span>
								<span class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 {badgeTone[row.status] ?? badgeTone.CANCELLED}">
									<span class="h-1.5 w-1.5 rounded-full bg-current"></span>
									{row.status.toLowerCase()}
								</span>
							</div>
							<p class="num mt-1 text-xs text-ink-400">
								fee {money(fee)} · net <span class="font-semibold text-ink-600">{money(row.net)}</span>
							</p>
						</div>
					</div>

					{#if row.status === 'REJECTED' || row.status === 'CANCELLED'}
						<p class="mt-3 flex items-center gap-1.5 text-xs text-ink-400">
							<Icon name="alert" size={12} />
							{row.status === 'REJECTED'
								? 'Rejected — the held amount was returned to your balance.'
								: 'Cancelled — the held amount was returned to your balance.'}
						</p>
					{:else}
						<div class="mt-3 flex items-center">
							{#each stages as step, i}
								{@const reached = i <= idx}
								<div class="flex items-center gap-1.5">
									<span class="grid h-5 w-5 place-items-center rounded-full {reached ? 'bg-forest-600 text-white' : 'bg-tray text-ink-300 ring-1 ring-line'}">
										<Icon name={step.icon} size={11} stroke={2.2} />
									</span>
									<span class="text-[10px] font-semibold uppercase tracking-wider {reached ? 'text-forest-700' : 'text-ink-400'}">
										{step.label}
									</span>
								</div>
								{#if i < stages.length - 1}
									<span class="mx-2 h-px flex-1 {i < idx ? 'bg-forest-400' : 'bg-line'}"></span>
								{/if}
							{/each}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>
