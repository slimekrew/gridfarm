<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDateTime, shortDate } from '#lib/format';
	import { feeFor, netOf, WITHDRAW } from '#lib/config';
	import Icon from '#lib/components/Icon.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let amount = $state<number>(WITHDRAW.min);
	let topupAmount = $state(200);
	const fee = $derived(feeFor(amount || 0));
	const net = $derived(netOf(amount || 0));

	const available = $derived(data.account?.available ?? 0);
	const canWithdraw = $derived(data.state.canRequest && available >= data.withdraw.min);

	const statusTone: Record<string, string> = {
		REQUESTED: 'text-amber-450',
		PROCESSING: 'text-amber-450',
		SENT: 'text-mint-400',
		REJECTED: 'text-red-400',
		CANCELLED: 'text-slate-500'
	};
</script>

<svelte:head>
	<title>Wallet — EarnValley</title>
</svelte:head>

<div class="space-y-5">
	<h1 class="flex items-center gap-2 text-2xl">
		<Icon name="wallet" size={20} class="text-mint-400" />
		Wallet
	</h1>

	{#if form?.error}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{form.error}</div>
	{/if}
	{#if form?.toppedUp}
		<div
			class="flex items-center gap-2 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400"
		>
			<Icon name="check" size={15} />
			<span><span class="num">{money(form.toppedUp)}</span> added to your balance.</span>
		</div>
	{/if}
	{#if form?.requested}
		<div
			class="flex items-start gap-2 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400"
		>
			<Icon name="check" size={15} class="mt-0.5 shrink-0" />
			<span>
				Payout requested. <span class="num">{money(form.requested)}</span> will arrive after the
				<span class="num">{money(form.fee)}</span> fee is taken. It clears in the next 09:00 or 21:00 window.
			</span>
		</div>
	{/if}

	<div class="grid gap-3 sm:grid-cols-3">
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<div class="flex items-center justify-between">
				<p class="label">Available</p>
				<Icon name="wallet" size={16} class="text-mint-400/70" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight text-mint-400">{money(available)}</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<div class="flex items-center justify-between">
				<p class="label">Pending</p>
				<Icon name="hourglass" size={16} class="text-slate-500" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight">{money(data.account?.pending ?? 0)}</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<div class="flex items-center justify-between">
				<p class="label">Withdrawn to date</p>
				<Icon name="trend" size={16} class="text-slate-500" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight">{money(data.account?.lifetimeWithdrawn ?? 0)}</p>
		</div>
	</div>

	<div class="grid gap-5 lg:grid-cols-2">
		<section class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<h2 class="flex items-center gap-2 text-lg">
				<Icon name="banknote" size={17} class="text-mint-400" />
				Cash out
			</h2>
			<p class="mt-1 text-sm text-slate-400">
				Minimum <span class="num text-slate-300">{money(data.withdraw.min)}</span>, maximum
				<span class="num text-slate-300">{money(data.withdraw.max)}</span>. One payout in flight at a time, and a
				hard 48-hour gap between them.
			</p>

			{#if data.state.pending}
				<div class="mt-4 rounded-xl border border-amber-450/30 bg-amber-450/[0.06] p-4">
					<p class="flex items-center gap-2 text-sm font-semibold text-amber-450">
						<Icon name="clock" size={14} />
						<span class="num">{money(data.state.pending.amount)}</span> ·
						{data.state.pending.status.toLowerCase()}
					</p>
					<p class="mt-1 text-xs text-slate-400">
						Requested <span class="num">{shortDateTime(data.state.pending.createdAt)}</span>.
						{#if data.state.nextEligibleAt}
							Next payout opens <span class="num">{shortDateTime(data.state.nextEligibleAt)}</span>.
						{/if}
					</p>
					{#if data.state.pending.status === 'REQUESTED'}
						<form method="POST" action="?/cancel" class="mt-3">
							<input type="hidden" name="id" value={data.state.pending.id} />
							<button
								class="inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-medium text-slate-300"
								type="submit"
							>
								<Icon name="x" size={13} />
								Cancel request
							</button>
						</form>
					{/if}
				</div>
			{:else if !data.state.canRequest}
				<p class="mt-4 rounded-xl border border-ink-700 bg-ink-800/60 px-4 py-3 text-sm text-slate-400">
					{data.state.reason}
				</p>
			{:else}
				<form method="POST" action="?/withdraw" class="mt-4 space-y-3">
					<label class="block">
						<span class="mb-1.5 block text-sm font-medium text-slate-300">Amount</span>
						<input
							name="amount"
							type="number"
							min={data.withdraw.min}
							max={Math.min(data.withdraw.max, available)}
							step="1"
							bind:value={amount}
							class="w-full rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-base outline-none focus:border-mint-500"
						/>
					</label>

					<div class="flex flex-wrap gap-2">
						{#each [data.withdraw.min, 500, 1000, available] as preset}
							{#if preset >= data.withdraw.min && preset <= available}
								<button
									type="button"
									onclick={() => (amount = preset)}
									class="num rounded-lg border border-ink-600 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-ink-800"
								>
									{money(preset)}
								</button>
							{/if}
						{/each}
					</div>

					<label class="block">
						<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-300">
							<Icon name="phone" size={14} class="text-slate-500" />
							GCash number
						</span>
						<input
							name="destination"
							type="tel"
							required
							value={data.gcash ?? ''}
							readonly={data.gcashLocked}
							class="w-full rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-base tracking-wide outline-none focus:border-mint-500 read-only:opacity-60"
							placeholder="09171234567"
						/>
						{#if data.gcashLocked}
							<span class="mt-1.5 flex items-center gap-1.5 text-xs text-amber-450">
								<Icon name="lock" size={12} />
								Locked after your first payout. Message support to change it.
							</span>
						{/if}
					</label>

					<div class="rounded-xl bg-ink-800 px-4 py-3 text-sm">
						<div class="flex justify-between text-slate-400">
							<span>Fee ({(data.withdraw.feeRate * 100).toFixed(0)}% + {money(data.withdraw.feeFlat)})</span>
							<span class="num">−{money(fee)}</span>
						</div>
						<div class="mt-1 flex justify-between font-semibold">
							<span>You receive</span>
							<span class="num text-mint-400">{money(net)}</span>
						</div>
					</div>

					<button
						type="submit"
						disabled={!canWithdraw}
						class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 disabled:opacity-40"
					>
						<Icon name="arrow-up-right" size={17} />
						Request payout
					</button>
				</form>
			{/if}
		</section>

		<section class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<h2 class="flex items-center gap-2 text-lg">
				<Icon name="plus" size={17} class="text-mint-400" />
				Top up
			</h2>
			<p class="mt-1 text-sm text-slate-400">
				Demo build — top-ups credit instantly. A production build replaces this with a payment provider webhook
				and a signed callback.
			</p>

			<form method="POST" action="?/topup" class="mt-4 space-y-3">
				<div class="grid grid-cols-2 gap-2">
					{#each [200, 800, 3000, 12000] as preset}
						<button
							type="button"
							onclick={() => (topupAmount = preset)}
							class="num rounded-xl border border-ink-600 px-3 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-ink-800"
						>
							{money(preset)}
						</button>
					{/each}
				</div>
				<input
					name="amount"
					type="number"
					min="1"
					step="1"
					bind:value={topupAmount}
					class="w-full rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-base outline-none focus:border-mint-500"
				/>
				<button
					type="submit"
					class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-mint-500 px-4 py-3 text-base font-bold text-mint-400 transition hover:bg-mint-500/10"
				>
					<Icon name="banknote" size={17} />
					Add <span class="num">{money(topupAmount)}</span>
				</button>
			</form>
		</section>
	</div>

	<section class="rounded-2xl border border-ink-700 bg-ink-900">
		<div class="flex items-center justify-between border-b border-ink-800 px-5 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="clock" size={16} class="text-slate-500" />
				Payout history
			</h2>
			<span class="num text-xs text-slate-500">{data.history.length}</span>
		</div>
		{#if data.history.length === 0}
			<p class="px-5 py-6 text-sm text-slate-500">No payouts yet.</p>
		{:else}
			<ul class="divide-y divide-ink-800">
				{#each data.history as row}
					<li class="flex items-center justify-between px-5 py-3">
						<div>
							<p class="font-medium">
								<span class="num">{money(row.amount)}</span>
								<span class="mx-1 text-slate-600">→</span>
								<span class="num text-slate-300">{row.destination}</span>
							</p>
							<p class="num text-xs text-slate-500">{shortDate(row.createdAt)}</p>
						</div>
						<div class="text-right">
							<p class="text-sm font-semibold {statusTone[row.status] ?? 'text-slate-400'}">
								{row.status.toLowerCase()}
							</p>
							<p class="num text-xs text-slate-500">net {money(row.net)}</p>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="rounded-2xl border border-ink-700 bg-ink-900">
		<div class="border-b border-ink-800 px-5 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="chart" size={16} class="text-slate-500" />
				Activity
			</h2>
		</div>
		{#if data.ledger.length === 0}
			<p class="px-5 py-6 text-sm text-slate-500">Nothing yet.</p>
		{:else}
			<ul class="divide-y divide-ink-800">
				{#each data.ledger as row}
					<li class="flex items-center justify-between px-5 py-2.5 text-sm">
						<div>
							<p class="text-slate-300">{row.note ?? row.kind.toLowerCase()}</p>
							<p class="num text-xs text-slate-500">{shortDateTime(row.createdAt)}</p>
						</div>
						<span class="num font-semibold {row.amount >= 0 ? 'text-mint-400' : 'text-slate-400'}">
							{row.amount >= 0 ? '+' : ''}{money(row.amount)}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
