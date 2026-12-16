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
		REQUESTED: 'text-honey-600',
		PROCESSING: 'text-honey-600',
		SENT: 'text-forest-600',
		REJECTED: 'text-coral-600',
		CANCELLED: 'text-ink-400'
	};
</script>

<svelte:head>
	<title>Wallet — EarnValley</title>
</svelte:head>

<div class="space-y-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="flex items-center gap-2.5 text-2xl">
				<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200 text-forest-700">
					<Icon name="wallet" size={18} />
				</span>
				Wallet
			</h1>
			<p class="mt-1.5 text-sm text-ink-500">Two buckets. Both cash out.</p>
		</div>
	</div>

	{#if form?.error}
		<div
			class="enter-pop flex items-start gap-2 rounded-2xl border border-coral-300 bg-coral-100 px-4 py-3 text-sm font-medium text-coral-600"
			role="alert"
		>
			<Icon name="alert" size={16} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}
	{#if form?.toppedUp}
		<div
			class="enter-pop flex items-center gap-2 rounded-2xl border border-honey-300 bg-honey-100 px-4 py-3 text-sm font-semibold text-honey-600"
			role="status"
		>
			<Icon name="check" size={16} />
			<span><span class="num">{money(form.toppedUp)}</span> added to credit.</span>
		</div>
	{/if}
	{#if form?.requested}
		<div
			class="enter-pop flex items-start gap-2 rounded-2xl border border-forest-200 bg-forest-100 px-4 py-3 text-sm font-semibold text-forest-700"
			role="status"
		>
			<Icon name="check" size={16} class="mt-0.5 shrink-0" />
			<span>
				Payout requested — <span class="num">{money(form.requested)}</span> after the
				<span class="num">{money(form.fee)}</span> fee.
			</span>
		</div>
	{/if}

	<!-- Two buckets, two colours: emerald hero for farm income, white + honey for top-up credit. -->
	<div class="stagger grid gap-3 sm:grid-cols-2">
		<div class="hero-card relative overflow-hidden rounded-[24px] p-5">
			<div class="flex items-center justify-between">
				<p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/65">Earned · farms &amp; invites</p>
				<span class="grid h-8 w-8 place-items-center rounded-xl bg-white/10 text-lime-400">
					<Icon name="coins" size={16} />
				</span>
			</div>
			<p class="num mt-1.5 text-3xl font-semibold tracking-tight text-white">{money(earned)}</p>
			<p class="num mt-1.5 text-xs text-white/65">
				{money(data.account?.lifetimeEarned ?? 0)} all time · {money(data.account?.held ?? 0)} in review
			</p>
		</div>
		<div class="panel relative overflow-hidden p-5">
			<div class="flex items-center justify-between">
				<p class="label">Credit · top-ups</p>
				<span class="grid h-8 w-8 place-items-center rounded-xl bg-honey-100 text-honey-600">
					<Icon name="bank" size={16} />
				</span>
			</div>
			<p class="num mt-1.5 text-3xl font-semibold tracking-tight text-honey-600">{money(credit)}</p>
			<p class="num mt-1.5 text-xs text-ink-400">
				{money(data.account?.lifetimeDeposited ?? 0)} topped up · {money(data.account?.lifetimeWithdrawn ?? 0)}
				paid out
			</p>
		</div>
	</div>

	<div class="grid gap-4 lg:grid-cols-2">
		<!-- Cash out -->
		<section class="enter panel p-5">
			<h2 class="flex items-center gap-2 text-lg">
				<span class="grid h-8 w-8 place-items-center rounded-xl bg-forest-100 text-forest-600">
					<Icon name="send" size={16} />
				</span>
				Cash out
			</h2>

			<!-- Source switch: the two buckets stay visually separate all the way down. -->
			<div class="recessed mt-4 grid grid-cols-2 gap-1 p-1" role="group" aria-label="Payout source">
				<button
					type="button"
					aria-pressed={source === 'earned'}
					onclick={() => {
						source = 'earned';
						amount = Math.max(WITHDRAW.min, Math.min(earned, WITHDRAW.max));
					}}
					class="pressable rounded-xl px-3 py-2.5 text-left {source === 'earned'
						? 'bg-forest-700 text-white shadow-[0_8px_18px_-12px_rgba(4,38,28,0.7)]'
						: 'text-ink-500 hover:bg-card hover:text-ink-900'}"
				>
					<span class="block text-[10px] font-semibold uppercase tracking-[0.08em] {source === 'earned' ? 'text-white/65' : 'text-ink-400'}">Earned</span>
					<span class="num text-sm font-semibold">{money(earned)}</span>
				</button>
				<button
					type="button"
					aria-pressed={source === 'credit'}
					onclick={() => {
						source = 'credit';
						amount = Math.max(WITHDRAW.min, Math.min(credit, WITHDRAW.max));
					}}
					class="pressable rounded-xl px-3 py-2.5 text-left {source === 'credit'
						? 'bg-honey-400 text-ink-950 shadow-[0_8px_18px_-12px_rgba(168,117,26,0.7)]'
						: 'text-ink-500 hover:bg-card hover:text-ink-900'}"
				>
					<span class="block text-[10px] font-semibold uppercase tracking-[0.08em] {source === 'credit' ? 'text-ink-700' : 'text-ink-400'}">Credit</span>
					<span class="num text-sm font-semibold">{money(credit)}</span>
				</button>
			</div>

			<p class="mt-2.5 text-sm text-ink-500">
				Min <span class="num font-medium text-ink-700">{money(data.withdraw.min)}</span> · max
				<span class="num font-medium text-ink-700">{money(data.withdraw.max)}</span> · one payout at a time
			</p>

			{#if !data.state.hasFarm}
				<!-- Locked state reads as locked: muted, dashed, no solid CTA. -->
				<div class="recessed mt-3 flex items-start gap-3 p-4" role="note">
					<span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-card text-ink-500 ring-1 ring-line">
						<Icon name="lock" size={16} />
					</span>
					<div class="min-w-0">
						<p class="text-sm font-semibold text-ink-800">Plant a farm first</p>
						<p class="mt-0.5 text-sm text-ink-500">Cash out unlocks once you own at least one farm.</p>
						<a
							href="/farm"
							class="pressable mt-2 inline-flex items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-xs font-semibold text-ink-600 hover:border-forest-400 hover:text-forest-700"
						>
							<Icon name="grid" size={13} stroke={1.8} />
							See tiers
						</a>
					</div>
				</div>
			{:else if data.state.open}
				<div class="recessed mt-3 p-4">
					<p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-honey-600">
						<Icon name="clock" size={14} />
						<span class="num">{money(data.state.open.amount)}</span> ·
						{data.state.open.status.toLowerCase()}
						<span class="rounded-full border border-line-strong bg-card px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-500">
							{data.state.open.source}
						</span>
					</p>
					<p class="mt-1 text-xs text-ink-500">
						Requested <span class="num">{shortDateTime(data.state.open.createdAt)}</span>.
						{#if data.state.nextEligibleAt}
							Next opens <span class="num">{shortDateTime(data.state.nextEligibleAt)}</span>.
						{/if}
					</p>
					{#if data.state.open.status === 'REQUESTED'}
						<form method="POST" action="?/cancel" class="mt-3">
							<input type="hidden" name="id" value={data.state.open.id} />
							<button
								class="pressable inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-3.5 py-1.5 text-xs font-semibold text-ink-600 hover:border-coral-300 hover:text-coral-600"
								type="submit"
							>
								<Icon name="x" size={13} />
								Cancel request
							</button>
						</form>
					{/if}
				</div>
			{:else if !data.state.canRequest}
				<p class="recessed mt-3 px-4 py-3 text-sm text-ink-500">{data.state.reason}</p>
			{:else if available < data.withdraw.min}
				<p class="recessed mt-3 px-4 py-3 text-sm text-ink-500">
					<span class="num font-semibold text-ink-800">{money(data.withdraw.min - available)}</span> more {bucketLabel.toLowerCase()}
					to reach the minimum.
				</p>
			{:else}
				<form method="POST" action="?/withdraw" class="mt-4 space-y-4">
					<input type="hidden" name="source" value={source} />

					<label class="block">
						<span class="mb-1.5 block text-sm font-medium text-ink-700">Amount</span>
						<div class="flex items-center gap-2 rounded-2xl border border-line-strong bg-tray px-3.5 transition focus-within:border-forest-500 focus-within:ring-4 focus-within:ring-forest-500/15">
							<span class="num text-lg font-semibold text-ink-400">₱</span>
							<input
								name="amount"
								type="number"
								inputmode="numeric"
								min={data.withdraw.min}
								max={short}
								step="1"
								bind:value={amount}
								class="w-full bg-transparent py-3 text-lg font-semibold outline-none focus-visible:outline-none"
							/>
						</div>
					</label>

					<div class="flex flex-wrap gap-2">
						{#each [data.withdraw.min, 500, 1000, short] as preset}
							{#if preset >= data.withdraw.min && preset <= short}
								<button
									type="button"
									onclick={() => (amount = preset)}
									aria-pressed={amount === preset}
									class="pressable num rounded-full border px-3 py-1.5 text-xs font-semibold {amount === preset
										? 'border-forest-600 bg-forest-600 text-white'
										: 'border-line-strong bg-card text-ink-600 hover:border-forest-400'}"
								>
									{money(preset)}
								</button>
							{/if}
						{/each}
					</div>

					<label class="block">
						<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-700">
							<Icon name="phone" size={14} class="text-ink-400" />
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
							class="w-full rounded-2xl border border-line-strong bg-tray px-4 py-3 text-base tracking-wide transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15 read-only:opacity-60"
							placeholder="0917 123 4567…"
						/>
						{#if data.gcashLocked}
							<span class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-honey-600">
								<Icon name="lock" size={12} />
								Locked after your first payout.
							</span>
						{/if}
					</label>

					<div class="recessed px-4 py-3.5 text-sm">
						<div class="flex justify-between text-ink-500">
							<span>Fee ({(data.withdraw.feeRate * 100).toFixed(0)}% + {money(data.withdraw.feeFlat)})</span>
							<span class="num">−{money(fee)}</span>
						</div>
						<div class="mt-2 flex justify-between border-t border-dashed border-line-strong pt-2.5 font-semibold text-ink-900">
							<span>You receive</span>
							<span class="num text-base text-forest-600">{money(net)}</span>
						</div>
					</div>

					<button
						type="submit"
						disabled={!armable}
						class="pressable inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3.5 text-base font-bold text-white shadow-[0_14px_28px_-16px_rgba(10,168,142,0.8)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
					>
						<Icon name="arrow-up-right" size={17} />
						Cash out {bucketLabel.toLowerCase()}
					</button>
					<p class="text-center text-xs text-ink-400">
						Paid to GCash within one window. {bucketLabel} stays {bucketLabel === 'Earned' ? 'farm money' : 'top-up money'}.
					</p>
				</form>
			{/if}
		</section>

		<!-- Top up -->
		<section class="enter panel p-5" style="--d:60ms">
			<h2 class="flex items-center gap-2 text-lg">
				<span class="grid h-8 w-8 place-items-center rounded-xl bg-honey-100 text-honey-600">
					<Icon name="plus" size={16} />
				</span>
				Top up
			</h2>
			<p class="mt-1.5 text-sm text-ink-500">Credit buys farms. It cashes out too, from its own button.</p>

			<form method="POST" action="?/topup" class="mt-4 space-y-4">
				<div class="grid grid-cols-2 gap-2">
					{#each [200, 800, 3000, 12000] as preset}
						<button
							type="button"
							onclick={() => (topupAmount = preset)}
							aria-pressed={topupAmount === preset}
							class="pressable num rounded-2xl border px-3 py-3 text-sm font-semibold {topupAmount === preset
								? 'border-honey-400 bg-honey-100 text-honey-600'
								: 'border-line-strong bg-card text-ink-600 hover:border-honey-400'}"
						>
							{money(preset)}
						</button>
					{/each}
				</div>
				<label class="block">
					<span class="mb-1.5 block text-sm font-medium text-ink-700">Amount</span>
					<div class="flex items-center gap-2 rounded-2xl border border-line-strong bg-tray px-3.5 transition focus-within:border-honey-500 focus-within:ring-4 focus-within:ring-honey-500/15">
						<span class="num text-lg font-semibold text-ink-400">₱</span>
						<input
							name="amount"
							type="number"
							inputmode="numeric"
							min="1"
							step="1"
							bind:value={topupAmount}
							class="w-full bg-transparent py-3 text-lg font-semibold outline-none focus-visible:outline-none"
						/>
					</div>
				</label>
				<button
					type="submit"
					class="pressable inline-flex w-full items-center justify-center gap-2 rounded-full bg-honey-400 px-4 py-3.5 text-base font-bold text-ink-950 shadow-[0_14px_28px_-16px_rgba(168,117,26,0.8)] hover:bg-honey-300"
				>
					<Icon name="banknote" size={17} />
					Add <span class="num">{money(topupAmount)}</span>
				</button>
				<p class="flex items-center justify-center gap-1.5 text-center text-xs text-ink-400">
					<Icon name="shield" size={12} />
					Paid with GCash · credit lands instantly
				</p>
			</form>
		</section>
	</div>

	<section class="enter panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-line px-4 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="inbox" size={15} />
				</span>
				Payouts
			</h2>
			<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">{data.history.length}</span>
		</div>
		{#if data.history.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="payouts" size={48} class="shrink-0" />
				<p class="text-sm text-ink-500">No payouts yet. Your first one lands after a day of farming.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-line">
				{#each data.history as row}
					<li class="flex items-center justify-between gap-3 px-4 py-3.5">
						<div class="min-w-0">
							<p class="num flex items-center gap-1.5 text-sm font-medium">
								{money(row.amount)}
								<span class="text-ink-300">→</span>
								<span class="truncate text-ink-600">{row.destination}</span>
							</p>
							<p class="num text-xs text-ink-400">
								{shortDate(row.createdAt)} · from {row.source}
							</p>
						</div>
						<div class="shrink-0 text-right">
							<p class="text-sm font-semibold {statusTone[row.status] ?? 'text-ink-500'}">
								{row.status.toLowerCase()}
							</p>
							<p class="num text-xs text-ink-400">net {money(row.net)}</p>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="enter panel overflow-hidden">
		<div class="border-b border-line px-4 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="chart" size={15} />
				</span>
				Activity
			</h2>
		</div>
		{#if data.ledger.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="coins" size={48} class="shrink-0" />
				<p class="text-sm text-ink-500">Nothing yet. Every movement shows up here.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-line">
				{#each data.ledger as row}
					<li class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
						<div class="min-w-0">
							<p class="truncate text-ink-700">{row.note ?? row.kind.toLowerCase()}</p>
							<p class="num text-xs text-ink-400">{shortDateTime(row.createdAt)}</p>
						</div>
						<span class="num shrink-0 font-semibold {row.amount >= 0 ? 'text-forest-600' : 'text-ink-500'}">
							{row.amount >= 0 ? '+' : ''}{money(row.amount)}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
