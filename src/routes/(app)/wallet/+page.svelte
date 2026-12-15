<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDateTime, shortDate } from '#lib/format';
	import { feeFor, netOf, WITHDRAW } from '#lib/config';
	import Icon from '#lib/components/Icon.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const earned = $derived(data.account?.earned ?? 0);
	const credit = $derived(data.account?.credit ?? 0);

	let amount = $state<number>(WITHDRAW.min);
	let topupAmount = $state<number>(200);

	const fee = $derived(feeFor(amount || 0));
	const net = $derived(netOf(amount || 0));
	const canWithdraw = $derived(
		data.state.canRequest && data.state.hasFarm && earned >= data.withdraw.min
	);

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

<div class="space-y-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="flex items-center gap-2 text-2xl">
				<Icon name="wallet" size={19} class="text-mint-400" />
				Wallet
			</h1>
			<p class="mt-1 text-sm text-slate-400">Earned is cashable. Credit buys farms.</p>
		</div>
	</div>

	{#if form?.error}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
		>
			<Icon name="alert" size={15} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}
	{#if form?.toppedUp}
		<div
			class="enter-pop flex items-center gap-2 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400"
		>
			<Icon name="check" size={15} />
			<span><span class="num">{money(form.toppedUp)}</span> credit added.</span>
		</div>
	{/if}
	{#if form?.requested}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400"
		>
			<Icon name="check" size={15} class="mt-0.5 shrink-0" />
			<span>
				Payout requested — <span class="num">{money(form.requested)}</span> after the
				<span class="num">{money(form.fee)}</span> fee. It clears in the next window.
			</span>
		</div>
	{/if}

	<div class="stagger grid gap-2.5 sm:grid-cols-2">
		<div class="rounded-2xl border border-mint-500/30 bg-mint-500/[0.05] p-5">
			<div class="flex items-center justify-between">
				<p class="label">Earned · withdrawable</p>
				<Icon name="coins" size={16} class="text-mint-400/70" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight text-mint-400">{money(earned)}</p>
			<p class="num mt-1 text-xs text-slate-500">
				{money(data.account?.lifetimeEarned ?? 0)} all time · {money(data.account?.held ?? 0)} in review
			</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<div class="flex items-center justify-between">
				<p class="label">Credit · top-ups</p>
				<Icon name="banknote" size={16} class="text-slate-500" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight">{money(credit)}</p>
			<p class="num mt-1 text-xs text-slate-500">
				{money(data.account?.lifetimeDeposited ?? 0)} topped up · {money(data.account?.lifetimeWithdrawn ?? 0)}
				paid out
			</p>
		</div>
	</div>

	<div class="grid gap-4 lg:grid-cols-2">
		<!-- Cash out: earned only, needs a farm, one open order. -->
		<section class="enter card rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<h2 class="flex items-center gap-2 text-lg">
				<Icon name="send" size={17} class="text-mint-400" />
				Cash out
			</h2>
			<p class="mt-1 text-sm text-slate-400">
				Min <span class="num text-slate-300">{money(data.withdraw.min)}</span> · max
				<span class="num text-slate-300">{money(data.withdraw.max)}</span> · one payout at a time
			</p>

			{#if !data.state.hasFarm}
				<div class="mt-4 rounded-xl border border-ink-700 bg-ink-800/60 p-4">
					<p class="flex items-center gap-2 text-sm font-semibold text-slate-200">
						<Icon name="sprout" size={15} class="text-mint-400" />
						Plant a farm first
					</p>
					<p class="mt-1 text-sm text-slate-400">Cash out unlocks once you own at least one farm.</p>
					<a
						href="/farm"
						class="pressable mt-3 inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950 hover:bg-mint-400"
					>
						<Icon name="grid" size={15} />
						See tiers
					</a>
				</div>
			{:else if data.state.open}
				<div class="mt-4 rounded-xl border border-amber-450/30 bg-amber-450/[0.06] p-4">
					<p class="flex items-center gap-2 text-sm font-semibold text-amber-450">
						<Icon name="clock" size={14} />
						<span class="num">{money(data.state.open.amount)}</span> ·
						{data.state.open.status.toLowerCase()}
					</p>
					<p class="mt-1 text-xs text-slate-400">
						Requested <span class="num">{shortDateTime(data.state.open.createdAt)}</span>.
						{#if data.state.nextEligibleAt}
							Next opens <span class="num">{shortDateTime(data.state.nextEligibleAt)}</span>.
						{/if}
					</p>
					{#if data.state.open.status === 'REQUESTED'}
						<form method="POST" action="?/cancel" class="mt-3">
							<input type="hidden" name="id" value={data.state.open.id} />
							<button
								class="pressable inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-ink-800"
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
			{:else if earned < data.withdraw.min}
				<p class="mt-4 rounded-xl border border-ink-700 bg-ink-800/60 px-4 py-3 text-sm text-slate-400">
					You need <span class="num text-slate-200">{money(data.withdraw.min - earned)}</span> more earned to
					reach the minimum.
				</p>
			{:else}
				<form method="POST" action="?/withdraw" class="mt-4 space-y-3">
					<label class="block">
						<span class="mb-1.5 block text-sm font-medium text-slate-300">Amount</span>
						<input
							name="amount"
							type="number"
							min={data.withdraw.min}
							max={Math.min(data.withdraw.max, earned)}
							step="1"
							bind:value={amount}
							class="w-full rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-base outline-none transition focus:border-mint-500"
						/>
					</label>

					<div class="flex flex-wrap gap-2">
						{#each [data.withdraw.min, 500, 1000, earned] as preset}
							{#if preset >= data.withdraw.min && preset <= earned}
								<button
									type="button"
									onclick={() => (amount = preset)}
									class="pressable num rounded-lg border border-ink-600 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-ink-800"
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
							class="w-full rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-base tracking-wide outline-none transition focus:border-mint-500 read-only:opacity-60"
							placeholder="09171234567"
						/>
						{#if data.gcashLocked}
							<span class="mt-1.5 flex items-center gap-1.5 text-xs text-amber-450">
								<Icon name="lock" size={12} />
								Locked after your first payout.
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
						class="pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 hover:bg-mint-400 disabled:cursor-not-allowed disabled:opacity-40"
					>
						<Icon name="arrow-up-right" size={17} />
						Request payout
					</button>
				</form>
			{/if}
		</section>

		<!-- Top up: funds the credit bucket only. -->
		<section class="enter card rounded-2xl border border-ink-700 bg-ink-900 p-5" style="--d:60ms">
			<h2 class="flex items-center gap-2 text-lg">
				<Icon name="plus" size={17} class="text-mint-400" />
				Top up
			</h2>
			<p class="mt-1 text-sm text-slate-400">Credit buys farms. It is not withdrawable.</p>

			<form method="POST" action="?/topup" class="mt-4 space-y-3">
				<div class="grid grid-cols-2 gap-2">
					{#each [200, 800, 3000, 12000] as preset}
						<button
							type="button"
							onclick={() => (topupAmount = preset)}
							class="pressable num rounded-xl border px-3 py-2.5 text-sm font-semibold {topupAmount === preset
								? 'border-mint-500 bg-mint-500/10 text-mint-400'
								: 'border-ink-600 text-slate-200 hover:bg-ink-800'}"
						>
							{money(preset)}
						</button>
					{/each}
				</div>
				<label class="block">
					<span class="mb-1.5 block text-sm font-medium text-slate-300">Amount</span>
					<input
						name="amount"
						type="number"
						min="1"
						step="1"
						bind:value={topupAmount}
						class="w-full rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-base outline-none transition focus:border-mint-500"
					/>
				</label>
				<button
					type="submit"
					class="pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 hover:bg-mint-400"
				>
					<Icon name="banknote" size={17} />
					Add <span class="num">{money(topupAmount)}</span>
				</button>
				<p class="flex items-center justify-center gap-1.5 text-xs text-slate-500">
					<Icon name="shield" size={12} />
					Paid with GCash · credit lands instantly
				</p>
			</form>
		</section>
	</div>

	<section class="enter rounded-2xl border border-ink-700 bg-ink-900">
		<div class="flex items-center justify-between border-b border-ink-800 px-4 py-3">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="inbox" size={15} class="text-slate-500" />
				Payouts
			</h2>
			<span class="num text-xs text-slate-500">{data.history.length}</span>
		</div>
		{#if data.history.length === 0}
			<p class="px-4 py-6 text-sm text-slate-500">No payouts yet.</p>
		{:else}
			<ul class="stagger divide-y divide-ink-800">
				{#each data.history as row}
					<li class="flex items-center justify-between px-4 py-3">
						<div>
							<p class="num text-sm font-medium">
								{money(row.amount)}
								<span class="mx-1 text-slate-600">→</span>
								<span class="text-slate-300">{row.destination}</span>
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

	<section class="enter rounded-2xl border border-ink-700 bg-ink-900">
		<div class="border-b border-ink-800 px-4 py-3">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="chart" size={15} class="text-slate-500" />
				Activity
			</h2>
		</div>
		{#if data.ledger.length === 0}
			<p class="px-4 py-6 text-sm text-slate-500">Nothing yet.</p>
		{:else}
			<ul class="stagger divide-y divide-ink-800">
				{#each data.ledger as row}
					<li class="flex items-center justify-between px-4 py-2.5 text-sm">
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
