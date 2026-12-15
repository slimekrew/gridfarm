<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDateTime, shortDate } from '#lib/format';
	import { feeFor, netOf, WITHDRAW } from '#lib/config';
	import Icon from '#lib/components/Icon.svelte';
	import EmptyArt from '#lib/components/EmptyArt.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const earned = $derived(data.account?.earned ?? 0);
	const credit = $derived(data.account?.credit ?? 0);

	/** Which bucket is being cashed out. Both are cashable; the UI keeps them apart. */
	let source = $state<'earned' | 'credit'>('earned');
	let amount = $state<number>(WITHDRAW.min);
	let topupAmount = $state<number>(200);

	const available = $derived(source === 'earned' ? earned : credit);
	const bucketLabel = $derived(source === 'earned' ? 'Earned' : 'Credit');
	const fee = $derived(feeFor(amount || 0));
	const net = $derived(netOf(amount || 0));
	const short = $derived(Math.max(0, Math.min(available, data.withdraw.max)));
	const armable = $derived(
		data.state.canRequest && data.state.hasFarm && available >= data.withdraw.min
	);

	const statusTone: Record<string, string> = {
		REQUESTED: 'text-amber-450',
		PROCESSING: 'text-amber-450',
		SENT: 'text-mint-400',
		REJECTED: 'text-red-400',
		CANCELLED: 'text-moss-500'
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
			<p class="mt-1 text-sm text-moss-400">Two buckets. Both cash out.</p>
		</div>
	</div>

	{#if form?.error}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
			role="alert"
		>
			<Icon name="alert" size={15} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}
	{#if form?.toppedUp}
		<div
			class="enter-pop flex items-center gap-2 rounded-xl border border-gold-400/40 bg-gold-400/10 px-4 py-3 text-sm text-gold-300"
			role="status"
		>
			<Icon name="check" size={15} />
			<span><span class="num">{money(form.toppedUp)}</span> added to credit.</span>
		</div>
	{/if}
	{#if form?.requested}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400"
			role="status"
		>
			<Icon name="check" size={15} class="mt-0.5 shrink-0" />
			<span>
				Payout requested — <span class="num">{money(form.requested)}</span> after the
				<span class="num">{money(form.fee)}</span> fee.
			</span>
		</div>
	{/if}

	<!-- Two buckets, two colours: mint for farm income, gold for bought credit. -->
	<div class="stagger grid gap-2.5 sm:grid-cols-2">
		<div class="lit rounded-[20px] border border-mint-500/25 bg-mint-500/[0.06] p-5">
			<div class="flex items-center justify-between">
				<p class="label">Earned · farms &amp; invites</p>
				<Icon name="coins" size={16} class="text-mint-400/70" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight text-mint-400">{money(earned)}</p>
			<p class="num mt-1 text-xs text-moss-500">
				{money(data.account?.lifetimeEarned ?? 0)} all time · {money(data.account?.held ?? 0)} in review
			</p>
		</div>
		<div class="lit rounded-[20px] border border-gold-400/25 bg-gold-400/[0.05] p-5">
			<div class="flex items-center justify-between">
				<p class="label">Credit · top-ups</p>
				<Icon name="bank" size={16} class="text-gold-400/70" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight text-gold-300">{money(credit)}</p>
			<p class="num mt-1 text-xs text-moss-500">
				{money(data.account?.lifetimeDeposited ?? 0)} topped up · {money(data.account?.lifetimeWithdrawn ?? 0)}
				paid out
			</p>
		</div>
	</div>

	<div class="grid gap-4 lg:grid-cols-2">
		<!-- Cash out -->
		<section class="enter panel card p-5">
			<h2 class="flex items-center gap-2 text-lg">
				<Icon name="send" size={17} class="text-mint-400" />
				Cash out
			</h2>

			<!-- Source switch: the two buckets stay visually separate all the way down. -->
			<div class="recessed mt-3 grid grid-cols-2 gap-1 p-1" role="group" aria-label="Payout source">
				<button
					type="button"
					aria-pressed={source === 'earned'}
					onclick={() => {
						source = 'earned';
						amount = Math.max(WITHDRAW.min, Math.min(earned, WITHDRAW.max));
					}}
					class="pressable rounded-lg px-3 py-2 text-left {source === 'earned'
						? 'bg-mint-500/15 text-mint-400 ring-1 ring-mint-500/40'
						: 'text-moss-400 hover:text-white'}"
				>
					<span class="label block text-[10px]">Earned</span>
					<span class="num text-sm font-semibold">{money(earned)}</span>
				</button>
				<button
					type="button"
					aria-pressed={source === 'credit'}
					onclick={() => {
						source = 'credit';
						amount = Math.max(WITHDRAW.min, Math.min(credit, WITHDRAW.max));
					}}
					class="pressable rounded-lg px-3 py-2 text-left {source === 'credit'
						? 'bg-gold-400/15 text-gold-300 ring-1 ring-gold-400/40'
						: 'text-moss-400 hover:text-white'}"
				>
					<span class="label block text-[10px]">Credit</span>
					<span class="num text-sm font-semibold">{money(credit)}</span>
				</button>
			</div>

			<p class="mt-2.5 text-sm text-moss-400">
				Min <span class="num text-moss-300">{money(data.withdraw.min)}</span> · max
				<span class="num text-moss-300">{money(data.withdraw.max)}</span> · one payout at a time
			</p>

			{#if !data.state.hasFarm}
				<!-- Locked state reads as locked: muted, dashed, no solid CTA. -->
				<div class="recessed mt-3 flex items-start gap-3 p-4" role="note">
					<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink-800 text-moss-400">
						<Icon name="lock" size={16} />
					</span>
					<div class="min-w-0">
						<p class="text-sm font-semibold text-moss-300">Plant a farm first</p>
						<p class="mt-0.5 text-sm text-moss-500">Cash out unlocks once you own at least one farm.</p>
						<a
							href="/farm"
							class="pressable mt-2 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-ink-600 px-3 py-1.5 text-xs font-semibold text-moss-300 hover:border-mint-500/50 hover:text-mint-400"
						>
							<Icon name="grid" size={13} stroke={1.8} />
							See tiers
						</a>
					</div>
				</div>
			{:else if data.state.open}
				<div class="recessed mt-3 p-4">
					<p class="flex items-center gap-2 text-sm font-semibold text-amber-450">
						<Icon name="clock" size={14} />
						<span class="num">{money(data.state.open.amount)}</span> ·
						{data.state.open.status.toLowerCase()}
						<span class="rounded-full border border-ink-600 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-moss-400">
							{data.state.open.source}
						</span>
					</p>
					<p class="mt-1 text-xs text-moss-400">
						Requested <span class="num">{shortDateTime(data.state.open.createdAt)}</span>.
						{#if data.state.nextEligibleAt}
							Next opens <span class="num">{shortDateTime(data.state.nextEligibleAt)}</span>.
						{/if}
					</p>
					{#if data.state.open.status === 'REQUESTED'}
						<form method="POST" action="?/cancel" class="mt-3">
							<input type="hidden" name="id" value={data.state.open.id} />
							<button
								class="pressable inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-medium text-moss-300 hover:bg-ink-800"
								type="submit"
							>
								<Icon name="x" size={13} />
								Cancel request
							</button>
						</form>
					{/if}
				</div>
			{:else if !data.state.canRequest}
				<p class="recessed mt-3 px-4 py-3 text-sm text-moss-400">{data.state.reason}</p>
			{:else if available < data.withdraw.min}
				<p class="recessed mt-3 px-4 py-3 text-sm text-moss-400">
					<span class="num text-moss-200">{money(data.withdraw.min - available)}</span> more {bucketLabel.toLowerCase()}
					to reach the minimum.
				</p>
			{:else}
				<form method="POST" action="?/withdraw" class="mt-3 space-y-3">
					<input type="hidden" name="source" value={source} />

					<label class="block">
						<span class="mb-1.5 block text-sm font-medium text-moss-300">Amount</span>
						<div class="flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-800 px-3 focus-within:border-mint-500">
							<span class="num text-base text-moss-400">₱</span>
							<input
								name="amount"
								type="number"
								inputmode="numeric"
								min={data.withdraw.min}
								max={short}
								step="1"
								bind:value={amount}
								class="w-full bg-transparent py-3 text-base outline-none"
							/>
						</div>
					</label>

					<div class="flex flex-wrap gap-2">
						{#each [data.withdraw.min, 500, 1000, short] as preset}
							{#if preset >= data.withdraw.min && preset <= short}
								<button
									type="button"
									onclick={() => (amount = preset)}
									class="pressable num rounded-lg border px-2.5 py-1.5 text-xs {amount === preset
										? 'border-mint-500 bg-mint-500/10 text-mint-400'
										: 'border-ink-600 text-moss-300 hover:bg-ink-800'}"
								>
									{money(preset)}
								</button>
							{/if}
						{/each}
					</div>

					<label class="block">
						<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-moss-300">
							<Icon name="phone" size={14} class="text-moss-500" />
							GCash number
						</span>
						<input
							name="destination"
							type="tel"
							inputmode="numeric"
							autocomplete="tel"
							required
							value={data.gcash ?? ''}
							readonly={data.gcashLocked}
							class="w-full rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-base tracking-wide outline-none transition focus:border-mint-500 read-only:opacity-60"
							placeholder="0917 123 4567"
						/>
						{#if data.gcashLocked}
							<span class="mt-1.5 flex items-center gap-1.5 text-xs text-amber-450">
								<Icon name="lock" size={12} />
								Locked after your first payout.
							</span>
						{/if}
					</label>

					<div class="recessed px-4 py-3 text-sm">
						<div class="flex justify-between text-moss-400">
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
						disabled={!armable}
						class="pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 hover:bg-mint-400 disabled:cursor-not-allowed disabled:opacity-40"
					>
						<Icon name="arrow-up-right" size={17} />
						Cash out {bucketLabel.toLowerCase()}
					</button>
					<p class="text-center text-xs text-moss-500">
						Paid to GCash within one window. {bucketLabel} stays {bucketLabel === 'Earned' ? 'farm money' : 'top-up money'}.
					</p>
				</form>
			{/if}
		</section>

		<!-- Top up -->
		<section class="enter panel card p-5" style="--d:60ms">
			<h2 class="flex items-center gap-2 text-lg">
				<Icon name="plus" size={17} class="text-gold-400" />
				Top up
			</h2>
			<p class="mt-1 text-sm text-moss-400">Credit buys farms. It cashes out too, from its own button.</p>

			<form method="POST" action="?/topup" class="mt-3 space-y-3">
				<div class="grid grid-cols-2 gap-2">
					{#each [200, 800, 3000, 12000] as preset}
						<button
							type="button"
							onclick={() => (topupAmount = preset)}
							aria-pressed={topupAmount === preset}
							class="pressable num rounded-xl border px-3 py-2.5 text-sm font-semibold {topupAmount === preset
								? 'border-gold-400/70 bg-gold-400/10 text-gold-300'
								: 'border-ink-600 text-moss-300 hover:bg-ink-800'}"
						>
							{money(preset)}
						</button>
					{/each}
				</div>
				<label class="block">
					<span class="mb-1.5 block text-sm font-medium text-moss-300">Amount</span>
					<div class="flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-800 px-3 focus-within:border-gold-400">
						<span class="num text-base text-moss-400">₱</span>
						<input
							name="amount"
							type="number"
							inputmode="numeric"
							min="1"
							step="1"
							bind:value={topupAmount}
							class="w-full bg-transparent py-3 text-base outline-none"
						/>
					</div>
				</label>
				<button
					type="submit"
					class="pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold-400 px-4 py-3 text-base font-bold text-ink-950 hover:bg-gold-300"
				>
					<Icon name="banknote" size={17} />
					Add <span class="num">{money(topupAmount)}</span>
				</button>
				<p class="flex items-center justify-center gap-1.5 text-center text-xs text-moss-500">
					<Icon name="shield" size={12} />
					Paid with GCash · credit lands instantly
				</p>
			</form>
		</section>
	</div>

	<section class="enter panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-ink-800 px-4 py-3">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="inbox" size={15} class="text-moss-500" />
				Payouts
			</h2>
			<span class="num text-xs text-moss-500">{data.history.length}</span>
		</div>
		{#if data.history.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="payouts" size={44} class="shrink-0 text-moss-500" />
				<p class="text-sm text-moss-400">No payouts yet. Your first one lands after a day of farming.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-ink-800">
				{#each data.history as row}
					<li class="flex items-center justify-between gap-3 px-4 py-3">
						<div class="min-w-0">
							<p class="num flex items-center gap-1.5 text-sm font-medium">
								{money(row.amount)}
								<span class="text-moss-600">→</span>
								<span class="truncate text-moss-300">{row.destination}</span>
							</p>
							<p class="num text-xs text-moss-500">
								{shortDate(row.createdAt)} · from {row.source}
							</p>
						</div>
						<div class="shrink-0 text-right">
							<p class="text-sm font-semibold {statusTone[row.status] ?? 'text-moss-400'}">
								{row.status.toLowerCase()}
							</p>
							<p class="num text-xs text-moss-500">net {money(row.net)}</p>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="enter panel overflow-hidden">
		<div class="border-b border-ink-800 px-4 py-3">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="chart" size={15} class="text-moss-500" />
				Activity
			</h2>
		</div>
		{#if data.ledger.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="coins" size={44} class="shrink-0 text-moss-500" />
				<p class="text-sm text-moss-400">Nothing yet. Every movement shows up here.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-ink-800">
				{#each data.ledger as row}
					<li class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
						<div class="min-w-0">
							<p class="truncate text-moss-300">{row.note ?? row.kind.toLowerCase()}</p>
							<p class="num text-xs text-moss-500">{shortDateTime(row.createdAt)}</p>
						</div>
						<span class="num shrink-0 font-semibold {row.amount >= 0 ? 'text-mint-400' : 'text-moss-400'}">
							{row.amount >= 0 ? '+' : ''}{money(row.amount)}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
