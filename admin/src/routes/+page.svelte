<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDateTime } from '#lib/format';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import AdminHeader from '../lib/AdminHeader.svelte';
	import Pagination from '../lib/Pagination.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	/** Two-step reject: first click arms, second click submits. */
	let rejectId = $state<string | null>(null);

	$effect(() => {
		if (form?.error) toast('error', form.error);
		else if (form?.tick) {
			toast(
				'success',
				`Settlement for ${form.tick.day}: credited ${money(form.tick.credited)} across ${form.tick.farms} farms, ${form.tick.expired} finished.`
			);
		}
	});
</script>

<svelte:head>
	<title>Payout desk — EarnValley Admin</title>
</svelte:head>

<AdminHeader email={data.email} appUrl={data.appUrl} />

<main class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="flex items-center gap-2.5 text-2xl">
				<span class="grid h-9 w-9 place-items-center rounded-xl bg-honey-100 text-honey-600">
					<Icon name="shield" size={18} />
				</span>
				Payout desk
			</h1>
			<p class="mt-1.5 text-sm text-ink-500">
				Mark processing first, then Pay now sends via GKAS automatically. Small payouts clear the fast lane — anything above
				<span class="num font-medium text-ink-700">₱20,000</span> is flagged for review.
			</p>
		</div>
	</div>

	<div class="grid gap-3 sm:grid-cols-4">
		<div class="panel p-4">
			<div class="flex items-center justify-between">
				<p class="label">In queue</p>
				<Icon name="clock" size={15} class="text-ink-300" />
			</div>
			<p class="num mt-1.5 text-2xl font-semibold tracking-tight">{data.totals.count}</p>
		</div>
		<div class="panel p-4">
			<div class="flex items-center justify-between">
				<p class="label">Gross</p>
				<Icon name="coins" size={15} class="text-ink-300" />
			</div>
			<p class="num mt-1.5 text-2xl font-semibold tracking-tight">{money(data.totals.gross)}</p>
		</div>
		<div class="panel p-4">
			<div class="flex items-center justify-between">
				<p class="label">Net out</p>
				<Icon name="banknote" size={15} class="text-forest-500" />
			</div>
			<p class="num mt-1.5 text-2xl font-semibold tracking-tight text-forest-600">{money(data.totals.net)}</p>
		</div>
		<div class="panel p-4">
			<div class="flex items-center justify-between">
				<p class="label">Flagged</p>
				<Icon name="alert" size={15} class="text-honey-500" />
			</div>
			<p class="num mt-1.5 text-2xl font-semibold tracking-tight text-honey-600">{data.totals.review}</p>
		</div>
	</div>

	<form method="POST" action="?/tick" class="panel p-4">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<p class="flex items-center gap-2 text-sm font-semibold">
					<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-forest-600">
						<Icon name="hourglass" size={14} />
					</span>
					Run settlement
				</p>
				<p class="mt-1 max-w-xl text-xs text-ink-500">
					Runs the daily farm payout sweep: credits every farm whose 24-hour payout window has opened
					and marks finished farms expired. Safe to run again — each farm is claimed before it pays,
					so no farm can be credited twice.
				</p>
			</div>
			<button
				type="submit"
				class="pressable inline-flex items-center gap-1.5 rounded-full bg-forest-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-600"
			>
				<Icon name="trend" size={15} class="text-lime-400" />
				Run settlement
			</button>
		</div>
	</form>

	<div class="panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-line px-5 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="layers" size={15} />
				</span>
				Queue
			</h2>
			<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">{data.queue.total}</span>
		</div>
		{#if data.queue.rows.length === 0}
			<p class="px-5 py-8 text-center text-sm text-ink-400">Queue is empty.</p>
		{:else}
			<ul class="divide-y divide-line">
				{#each data.queue.rows as row}
					<li class="px-5 py-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div>
								<div class="flex flex-wrap items-center gap-2">
									<p class="num font-semibold">{money(row.amount)}</p>
									<span class="rounded-full bg-tray px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-500">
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
								</p>
								<p class="num text-xs text-ink-400">
									net {money(row.net)} · fee {money(row.fee)} · {shortDateTime(row.createdAt)}
								</p>
								{#if row.providerOrderNo}
									<p class="num text-xs text-ink-500">GKAS order {row.providerOrderNo}</p>
								{/if}
								{#if row.payoutError}
									<p class="mt-1 text-xs font-medium text-coral-600">{row.payoutError}</p>
								{/if}
							</div>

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
											Mark sent manual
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
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<Pagination page={data.queue.page} pages={data.queue.pages} total={data.queue.total} basePath="/" />
	</div>
</main>
