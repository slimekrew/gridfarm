<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDateTime, hoursUntilNextWindow } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';

	let { data }: { data: PageData } = $props();

	const account = $derived(data.account);
	const hours = $derived(hoursUntilNextWindow());
	const canCashOut = $derived((account?.available ?? 0) >= data.withdrawMin && data.withdrawal.canRequest);
</script>

<svelte:head>
	<title>Dashboard — EarnValley</title>
</svelte:head>

<div class="space-y-5">
	{#if data.farms.length === 0}
		<div class="rounded-2xl border border-mint-500/30 bg-mint-500/[0.06] p-5">
			<div class="flex items-center gap-2">
				<Icon name="sprout" size={18} class="text-mint-400" />
				<h2 class="text-lg">Your farm is empty</h2>
			</div>
			<p class="mt-1 text-sm text-slate-400">
				Top up <span class="num text-slate-200">{money(200)}</span> and plant your first Sprout. It pays
				<span class="num text-slate-200">{money(50)}</span> a day for 30 days.
			</p>
			<div class="mt-4 flex gap-2">
				<a
					href="/wallet"
					class="inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950"
				>
					<Icon name="banknote" size={15} />
					Top up
				</a>
				<a
					href="/farm"
					class="inline-flex items-center gap-1.5 rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-slate-200"
				>
					See tiers
					<Icon name="arrow-right" size={15} />
				</a>
			</div>
		</div>
	{/if}

	<div class="grid gap-3 sm:grid-cols-3">
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<div class="flex items-center justify-between">
				<p class="label">Available</p>
				<Icon name="wallet" size={16} class="text-mint-400/70" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight text-mint-400">{money(account?.available ?? 0)}</p>
			<p class="mt-1 text-xs text-slate-500">Ready to withdraw</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<div class="flex items-center justify-between">
				<p class="label">Pending</p>
				<Icon name="hourglass" size={16} class="text-slate-500" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight">{money(account?.pending ?? 0)}</p>
			<p class="mt-1 text-xs text-slate-500">Settles at midnight</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
			<div class="flex items-center justify-between">
				<p class="label">In flight</p>
				<Icon name="clock" size={16} class="text-slate-500" />
			</div>
			<p class="num mt-1 text-3xl font-semibold tracking-tight">{money(account?.held ?? 0)}</p>
			<p class="mt-1 text-xs text-slate-500">
				{#if data.withdrawal.pending}
					{data.withdrawal.pending.status.toLowerCase()}
				{:else}
					no payout open
				{/if}
			</p>
		</div>
	</div>

	<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
		<div class="flex items-start justify-between gap-4">
			<div>
				<p class="label flex items-center gap-1.5">
					<Icon name="coins" size={12} />
					Daily output
				</p>
				<p class="num mt-1 text-2xl font-semibold tracking-tight">
					{money(data.dailyTotal)}<span class="text-sm font-normal text-slate-500"> /day</span>
				</p>
			</div>
			<div class="text-right">
				<p class="label flex items-center justify-end gap-1.5">
					<Icon name="clock" size={12} />
					Next window
				</p>
				<p class="num mt-1 text-lg font-medium">
					{hours < 1 ? 'open now' : `${Math.floor(hours)}h ${Math.round((hours % 1) * 60)}m`}
				</p>
			</div>
		</div>

		<div class="mt-4 flex items-center gap-3">
			<div class="h-2 flex-1 overflow-hidden rounded-full bg-ink-800">
				<div
					class="h-full rounded-full bg-gradient-to-r from-mint-600 to-mint-400"
					style="width: {Math.round((data.filledSlots / data.totalSlots) * 100)}%"
				></div>
			</div>
			<span class="num text-xs font-medium text-slate-400">{data.filledSlots}/{data.totalSlots} slots</span>
		</div>

		<div class="mt-4 flex flex-wrap gap-2">
			<a
				href="/wallet"
				class="inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950"
			>
				<Icon name="banknote" size={15} />
				Cash out
			</a>
			<a
				href="/farm"
				class="inline-flex items-center gap-1.5 rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-slate-200"
			>
				<Icon name="sprout" size={15} />
				Buy a farm
			</a>
			{#if !data.withdrawal.canRequest && data.withdrawal.pending}
				<span
					class="inline-flex items-center gap-1.5 rounded-xl border border-amber-450/40 bg-amber-450/10 px-4 py-2.5 text-sm text-amber-450"
				>
					<Icon name="clock" size={15} />
					Payout in flight
				</span>
			{:else if canCashOut}
				<span
					class="inline-flex items-center gap-1.5 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-2.5 text-sm text-mint-400"
				>
					<Icon name="check" size={15} />
					Ready to cash out
				</span>
			{/if}
		</div>
	</div>

	{#if data.farms.length}
		<div class="rounded-2xl border border-ink-700 bg-ink-900">
			<div class="flex items-center justify-between border-b border-ink-800 px-5 py-3.5">
				<h2 class="flex items-center gap-2 text-base">
					<Icon name="sprout" size={16} class="text-mint-400" />
					Running farms
				</h2>
				<span class="num text-xs text-slate-500">{data.farms.length} active</span>
			</div>
			<ul class="divide-y divide-ink-800">
				{#each data.farms as farm}
					<li class="flex items-center justify-between px-5 py-3.5">
						<div>
							<p class="font-medium capitalize">
								{farm.tier.toUpperCase()} · <span class="num text-slate-400">day {farm.day} of {farm.days}</span>
							</p>
							<p class="num text-xs text-slate-500">Expires {farm.expiresDay}</p>
						</div>
						<p class="num font-semibold text-mint-400">
							{money(farm.daily)}<span class="text-xs font-normal text-slate-500">/day</span>
						</p>
					</li>
				{/each}
			</ul>
		</div>
	{:else}
		<div class="rounded-2xl border border-dashed border-ink-700 p-8 text-center">
			<p class="text-sm text-slate-400">No farms running yet.</p>
			<a
				href="/farm"
				class="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950"
			>
				<Icon name="grid" size={15} />
				Open the farm grid
			</a>
		</div>
	{/if}

	<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
		<div class="flex items-center justify-between">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="gift" size={16} class="text-mint-400" />
				Welcome bonus
			</h2>
			<span class="num text-xs text-slate-500">{data.bonus.unlocked}/4 unlocked</span>
		</div>
		<div class="mt-3 grid grid-cols-4 gap-2">
			{#each [1, 2, 3, 4] as stage}
				{@const done = stage <= data.bonus.unlocked}
				<div
					class="rounded-xl border p-3 text-center {done
						? 'border-mint-500/40 bg-mint-500/10'
						: 'border-ink-700 bg-ink-800/40'}"
				>
					{#if done}
						<Icon name="check" size={14} class="mx-auto text-mint-400" />
					{:else}
						<Icon name="lock" size={14} class="mx-auto text-slate-600" />
					{/if}
					<p class="num mt-1.5 text-xs font-medium {done ? 'text-mint-400' : 'text-slate-500'}">{money(25)}</p>
				</div>
			{/each}
		</div>
		<a
			href="/bonus"
			class="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-mint-400 hover:underline"
		>
			See how to unlock
			<Icon name="arrow-right" size={14} />
		</a>
	</div>

	{#if data.withdrawal.pending}
		<div class="rounded-2xl border border-amber-450/30 bg-amber-450/[0.06] p-5">
			<p class="flex items-center gap-2 text-sm font-semibold text-amber-450">
				<Icon name="clock" size={15} />
				Payout in flight
			</p>
			<p class="mt-1 text-sm text-slate-400">
				<span class="num">{money(data.withdrawal.pending.amount)}</span> requested
				<span class="num">{shortDateTime(data.withdrawal.pending.createdAt)}</span> — status
				{data.withdrawal.pending.status.toLowerCase()}.
			</p>
			{#if data.withdrawal.nextEligibleAt}
				<p class="num mt-1 text-xs text-slate-500">
					Next payout opens {shortDateTime(data.withdrawal.nextEligibleAt)}.
				</p>
			{/if}
		</div>
	{/if}
</div>
