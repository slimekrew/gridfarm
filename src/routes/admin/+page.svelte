<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDateTime } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Payout desk — EarnValley</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="flex items-center gap-2 text-2xl">
				<Icon name="shield" size={19} class="text-amber-450" />
				Payout desk
			</h1>
			<p class="mt-1 text-sm text-moss-400">
				Approve, send, or reject. Small payouts clear the fast lane — anything above
				<span class="num text-moss-300">₱20,000</span> is flagged for review.
			</p>
		</div>
		<a
			href="/dashboard"
			class="inline-flex items-center gap-1.5 rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-moss-200"
		>
			<Icon name="grid" size={15} class="text-moss-500" />
			Back to app
		</a>
	</div>

	{#if form?.error}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{form.error}</div>
	{/if}
	{#if form?.tick}
		<div class="rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400">
			Sweep for {form.tick.day}: credited {money(form.tick.credited)} across {form.tick.farms} farms,
			{form.tick.expired} finished.
		</div>
	{/if}

	<div class="grid gap-3 sm:grid-cols-4">
		<div class="rounded-[20px] border border-ink-700 bg-ink-900 p-4">
			<div class="flex items-center justify-between">
				<p class="label">In queue</p>
				<Icon name="clock" size={15} class="text-moss-500" />
			</div>
			<p class="num mt-1 text-2xl font-semibold tracking-tight">{data.totals.count}</p>
		</div>
		<div class="rounded-[20px] border border-ink-700 bg-ink-900 p-4">
			<div class="flex items-center justify-between">
				<p class="label">Gross</p>
				<Icon name="coins" size={15} class="text-moss-500" />
			</div>
			<p class="num mt-1 text-2xl font-semibold tracking-tight">{money(data.totals.gross)}</p>
		</div>
		<div class="rounded-[20px] border border-ink-700 bg-ink-900 p-4">
			<div class="flex items-center justify-between">
				<p class="label">Net out</p>
				<Icon name="banknote" size={15} class="text-mint-400/70" />
			</div>
			<p class="num mt-1 text-2xl font-semibold tracking-tight text-mint-400">{money(data.totals.net)}</p>
		</div>
		<div class="rounded-[20px] border border-ink-700 bg-ink-900 p-4">
			<div class="flex items-center justify-between">
				<p class="label">Flagged</p>
				<Icon name="alert" size={15} class="text-amber-450/70" />
			</div>
			<p class="num mt-1 text-2xl font-semibold tracking-tight text-amber-450">{data.totals.review}</p>
		</div>
	</div>

	<form method="POST" action="?/tick" class="rounded-[20px] border border-ink-700 bg-ink-900 p-4">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<p class="flex items-center gap-2 text-sm font-semibold">
					<Icon name="hourglass" size={14} class="text-moss-500" />
					Daily tick
				</p>
				<p class="text-xs text-moss-500">
					Credits every farm whose 24-hour window has opened. Safe to replay — each farm is claimed before it pays.
				</p>
			</div>
			<button
				type="submit"
				class="inline-flex items-center gap-1.5 rounded-xl bg-ink-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-ink-600"
			>
				<Icon name="trend" size={15} />
				Run settlement
			</button>
		</div>
	</form>

	<div class="rounded-[20px] border border-ink-700 bg-ink-900">
		<div class="flex items-center justify-between border-b border-ink-800 px-5 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="layers" size={16} class="text-moss-500" />
				Queue
			</h2>
			<span class="num text-xs text-moss-500">{data.queue.length}</span>
		</div>
		{#if data.queue.length === 0}
			<p class="px-5 py-8 text-center text-sm text-moss-500">Queue is empty.</p>
		{:else}
			<ul class="divide-y divide-ink-800">
				{#each data.queue as row}
					<li class="px-5 py-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div>
								<div class="flex items-center gap-2">
									<p class="num font-semibold">{money(row.amount)}</p>
									<span class="rounded-full bg-ink-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-moss-400">
										{row.status.toLowerCase()}
									</span>
									<span
										class="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider {row.source ===
										'credit'
											? 'border-gold-400/40 bg-gold-400/10 text-gold-300'
											: 'border-mint-500/40 bg-mint-500/10 text-mint-400'}"
									>
										{row.source}
									</span>
									{#if row.review}
										<span class="inline-flex items-center gap-1 rounded-full bg-amber-450/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-450">
											<Icon name="alert" size={9} />
											review
										</span>
									{/if}
								</div>
								<p class="mt-1 text-sm text-moss-400">{row.email} → <span class="num">{row.destination}</span></p>
								<p class="num text-xs text-moss-500">
									net {money(row.net)} · fee {money(row.fee)} · {shortDateTime(row.createdAt)}
								</p>
							</div>

							<div class="flex flex-wrap gap-2">
								{#if row.status === 'REQUESTED'}
									<form method="POST" action="?/advance">
										<input type="hidden" name="id" value={row.id} />
										<input type="hidden" name="action" value="approve" />
										<button
											class="inline-flex items-center gap-1 rounded-lg bg-ink-700 px-3 py-1.5 text-xs font-semibold text-white"
											type="submit"
										>
											<Icon name="check" size={12} />
											Approve
										</button>
									</form>
								{/if}
								<form method="POST" action="?/advance">
									<input type="hidden" name="id" value={row.id} />
									<input type="hidden" name="action" value="send" />
									<button
										class="inline-flex items-center gap-1 rounded-lg bg-mint-500 px-3 py-1.5 text-xs font-bold text-ink-950"
										type="submit"
									>
										<Icon name="arrow-up-right" size={12} />
										Mark sent
									</button>
								</form>
								<form method="POST" action="?/advance">
									<input type="hidden" name="id" value={row.id} />
									<input type="hidden" name="action" value="reject" />
									<button
										class="inline-flex items-center gap-1 rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300"
										type="submit"
									>
										<Icon name="x" size={12} />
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
