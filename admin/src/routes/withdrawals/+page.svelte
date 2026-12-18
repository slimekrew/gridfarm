<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDateTime } from '#lib/format';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import AdminHeader from '../../lib/AdminHeader.svelte';
	import Pagination from '../../lib/Pagination.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let rejectId = $state<string | null>(null);

	$effect(() => {
		if (form?.error) toast('error', form.error);
	});

	const statusTone: Record<string, string> = {
		REQUESTED: 'bg-honey-100 text-honey-600',
		PROCESSING: 'bg-forest-100 text-forest-700',
		SENT: 'bg-teal-200 text-forest-800',
		REJECTED: 'bg-coral-100 text-coral-600',
		CANCELLED: 'bg-tray text-ink-500'
	};
</script>

<svelte:head>
	<title>Withdraw requests — EarnValley Admin</title>
</svelte:head>

<AdminHeader email={data.email} appUrl={data.appUrl} />

<main class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div>
		<h1 class="flex items-center gap-2.5 text-2xl">
			<span class="grid h-9 w-9 place-items-center rounded-xl bg-forest-100 text-forest-600">
				<Icon name="receipt" size={18} />
			</span>
			Withdraw requests
		</h1>
		<p class="mt-1.5 text-sm text-ink-500">
			All payout requests, oldest first. Mark processing first, then Pay now sends via GKAS automatically. <span class="num font-medium text-ink-700">{data.requests.total}</span>
			total · 10 per page.
		</p>
	</div>

	<nav class="flex flex-wrap gap-1.5" aria-label="Filter withdrawal status">
		{#each data.filters as filter}
			{@const active = data.status === filter}
			<a
				href={filter === 'ALL' ? '/withdrawals' : `/withdrawals?status=${filter}`}
				aria-current={active ? 'page' : undefined}
				class="pressable rounded-full border px-3.5 py-1.5 text-xs font-semibold {active
					? 'border-forest-700 bg-forest-700 text-white'
					: 'border-line bg-card text-ink-600 hover:border-forest-400'}"
			>
				{filter === 'ALL' ? 'All' : filter.charAt(0) + filter.slice(1).toLowerCase()}
			</a>
		{/each}
	</nav>

	<div class="panel overflow-hidden">
		{#if data.requests.rows.length === 0}
			<p class="px-5 py-8 text-center text-sm text-ink-400">No withdrawal requests on this page.</p>
		{:else}
			<ul class="divide-y divide-line">
				{#each data.requests.rows as row}
					<li class="px-5 py-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div>
								<div class="flex flex-wrap items-center gap-2">
									<p class="num font-semibold">{money(row.amount)}</p>
									<span class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider {statusTone[row.status] ?? 'bg-tray text-ink-500'}">
										{row.status.toLowerCase()}
									</span>
									<span class="rounded-full border border-line-strong bg-tray px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-500">
										{row.source}
									</span>
									<span class="rounded-full border border-line-strong bg-tray px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-500">
										{row.bankCode}
									</span>
									{#if row.review}
										<span class="inline-flex items-center gap-1 rounded-full bg-honey-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-honey-600">
											<Icon name="alert" size={9} />
											review
										</span>
									{/if}
								</div>
								<p class="mt-1.5 text-sm text-ink-600">
									{#if row.kind === 'affiliate'}<span class="mr-1 rounded-full bg-forest-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest-700">affiliate</span>{/if}
									{row.email} → <span class="num">{row.destination}</span>
									{#if row.payoutName}<span class="text-ink-500"> · {row.payoutName}</span>{/if}
								</p>
								<p class="num text-xs text-ink-400">
									net {money(row.net)} · fee {money(row.fee)} · requested {shortDateTime(row.createdAt)}
								</p>
								{#if row.providerOrderNo}
									<p class="num text-xs text-ink-500">GKAS order {row.providerOrderNo}</p>
								{/if}
								{#if row.payoutError}
									<p class="mt-1 text-xs font-medium text-coral-600">{row.payoutError}</p>
								{/if}
							</div>

							{#if row.status === 'REQUESTED' || row.status === 'PROCESSING'}
								<div class="flex flex-wrap items-center gap-2">
									{#if row.status === 'REQUESTED'}
										<form method="POST" action="?/advance">
											<input type="hidden" name="id" value={row.id} />
											<input type="hidden" name="action" value="approve" />
											<button
												class="pressable inline-flex items-center gap-1 rounded-full bg-tray px-3.5 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-line hover:bg-forest-100 hover:text-forest-700"
												type="submit"
											>
												<Icon name="check" size={12} />
												Mark processing
											</button>
										</form>
									{/if}
									{#if row.status === 'PROCESSING' && !row.providerOrderNo}
										<form method="POST" action="?/advance">
											<input type="hidden" name="id" value={row.id} />
											<input type="hidden" name="action" value="pay" />
											<button
												class="pressable inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-105"
												type="submit"
											>
												<Icon name="arrow-up-right" size={12} />
												Pay now
											</button>
										</form>
										<form method="POST" action="?/advance">
											<input type="hidden" name="id" value={row.id} />
											<input type="hidden" name="action" value="send" />
											<button
												class="pressable inline-flex items-center gap-1 rounded-full border border-line-strong bg-card px-3.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-forest-400"
												type="submit"
											>
												<Icon name="check" size={12} />
												Mark sent (manual)
											</button>
										</form>
									{/if}
									{#if row.status === 'PROCESSING' && row.providerOrderNo}
										<span class="rounded-full bg-forest-100 px-3 py-1.5 text-xs font-semibold text-forest-700">GKAS payout pending</span>
									{/if}
									{#if rejectId === row.id}
										<form method="POST" action="?/advance" class="inline-flex items-center gap-1.5">
											<input type="hidden" name="id" value={row.id} />
											<input type="hidden" name="action" value="reject" />
											<button
												class="pressable inline-flex items-center gap-1 rounded-full bg-coral-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-coral-600"
												type="submit"
											>
												<Icon name="x" size={12} />
												Confirm reject
											</button>
											<button
												type="button"
												onclick={() => (rejectId = null)}
												class="pressable rounded-full px-2.5 py-1.5 text-xs font-semibold text-ink-500 hover:bg-tray"
											>
												Cancel
											</button>
										</form>
									{:else if !row.providerOrderNo}
										<button
											type="button"
											onclick={() => (rejectId = row.id)}
											class="pressable inline-flex items-center gap-1 rounded-full border border-coral-300 px-3.5 py-1.5 text-xs font-semibold text-coral-600 hover:bg-coral-100"
										>
											<Icon name="x" size={12} />
											Reject
										</button>
									{/if}
								</div>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<Pagination
			page={data.requests.page}
			pages={data.requests.pages}
			total={data.requests.total}
			basePath="/withdrawals"
			status={data.status}
		/>
	</div>
</main>
