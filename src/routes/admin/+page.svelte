<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDateTime } from '$lib/format';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Payout desk — GridFarm</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-xl font-bold tracking-tight">Payout desk</h1>
			<p class="mt-1 text-sm text-slate-400">
				Approve, send, or reject. Small payouts clear the fast lane — anything above ₱20,000 is flagged for review.
			</p>
		</div>
		<a href="/dashboard" class="rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-slate-200">
			Back to app
		</a>
	</div>

	{#if form?.error}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{form.error}</div>
	{/if}
	{#if form?.tick}
		<div class="rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400">
			Tick for {form.tick.day}: settled {money(form.tick.settledTotal)} across {form.tick.settled} accounts,
			accrued {money(form.tick.accruedTotal)} across {form.tick.accruedUserDays} farms
			{form.tick.skipped ? ' (already ran today)' : ''}.
		</div>
	{/if}

	<div class="grid gap-3 sm:grid-cols-4">
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-4">
			<p class="text-xs uppercase tracking-wider text-slate-500">In queue</p>
			<p class="mt-1 text-2xl font-black">{data.totals.count}</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-4">
			<p class="text-xs uppercase tracking-wider text-slate-500">Gross</p>
			<p class="mt-1 text-2xl font-black">{money(data.totals.gross)}</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-4">
			<p class="text-xs uppercase tracking-wider text-slate-500">Net out</p>
			<p class="mt-1 text-2xl font-black text-mint-400">{money(data.totals.net)}</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-4">
			<p class="text-xs uppercase tracking-wider text-slate-500">Flagged</p>
			<p class="mt-1 text-2xl font-black text-amber-450">{data.totals.review}</p>
		</div>
	</div>

	<form method="POST" action="?/tick" class="rounded-2xl border border-ink-700 bg-ink-900 p-4">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<p class="text-sm font-semibold">Daily tick</p>
				<p class="text-xs text-slate-500">
					Settles pending into available, then accrues every live farm. Safe to replay — one run per day key.
				</p>
			</div>
			<button type="submit" class="rounded-xl bg-ink-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-600">
				Run settlement
			</button>
		</div>
	</form>

	<div class="rounded-2xl border border-ink-700 bg-ink-900">
		<div class="border-b border-ink-800 px-5 py-3.5">
			<h2 class="font-semibold">Queue</h2>
		</div>
		{#if data.queue.length === 0}
			<p class="px-5 py-8 text-center text-sm text-slate-500">Queue is empty.</p>
		{:else}
			<ul class="divide-y divide-ink-800">
				{#each data.queue as row}
					<li class="px-5 py-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div>
								<div class="flex items-center gap-2">
									<p class="font-semibold">{money(row.amount)}</p>
									<span class="rounded-full bg-ink-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
										{row.status.toLowerCase()}
									</span>
									{#if row.review}
										<span class="rounded-full bg-amber-450/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-450">
											review
										</span>
									{/if}
								</div>
								<p class="mt-1 text-sm text-slate-400">{row.email} → {row.destination}</p>
								<p class="text-xs text-slate-500">
									net {money(row.net)} · fee {money(row.fee)} · {shortDateTime(row.createdAt)}
								</p>
							</div>

							<div class="flex flex-wrap gap-2">
								{#if row.status === 'REQUESTED'}
									<form method="POST" action="?/advance">
										<input type="hidden" name="id" value={row.id} />
										<input type="hidden" name="action" value="approve" />
										<button class="rounded-lg bg-ink-700 px-3 py-1.5 text-xs font-semibold text-white" type="submit">
											Approve
										</button>
									</form>
								{/if}
								<form method="POST" action="?/advance">
									<input type="hidden" name="id" value={row.id} />
									<input type="hidden" name="action" value="send" />
									<button class="rounded-lg bg-mint-500 px-3 py-1.5 text-xs font-bold text-ink-950" type="submit">
										Mark sent
									</button>
								</form>
								<form method="POST" action="?/advance">
									<input type="hidden" name="id" value={row.id} />
									<input type="hidden" name="action" value="reject" />
									<button class="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300" type="submit">
										Reject
									</button>
								</form>
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
