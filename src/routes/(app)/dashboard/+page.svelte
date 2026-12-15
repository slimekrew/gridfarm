<script lang="ts">
	import type { PageData } from './$types';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Countdown from '#lib/components/Countdown.svelte';

	let { data }: { data: PageData } = $props();

	const account = $derived(data.account);
	const earned = $derived(account?.earned ?? 0);
	const credit = $derived(account?.credit ?? 0);
	const canCashOut = $derived(
		earned >= data.withdrawMin && data.withdrawal.canRequest && data.withdrawal.hasFarm
	);
	const empty = $derived(data.farms.length === 0);
</script>

<svelte:head>
	<title>Home — EarnValley</title>
</svelte:head>

<div class="space-y-4">
	<!-- Earned is the headline. Top-up credit sits in the header. -->
	<section
		class="enter relative overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 p-5 sm:p-6"
	>
		<div
			class="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-mint-500/10 blur-2xl"
		></div>

		<div class="relative flex flex-wrap items-start justify-between gap-4">
			<div>
				<p class="label flex items-center gap-1.5">
					<Icon name="coins" size={11} class="text-mint-400/80" />
					Earned from farms
				</p>
				<p class="num mt-1 text-4xl font-semibold tracking-tight text-mint-400 sm:text-5xl">
					{money(earned)}
				</p>
				<p class="mt-1.5 text-sm text-slate-400">
					{money(account?.lifetimeEarned ?? 0)} all time · cash out from {money(data.withdrawMin)}
				</p>
			</div>

			<div class="flex flex-wrap gap-2">
				<a
					href="/wallet"
					class="pressable inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950 hover:bg-mint-400"
				>
					<Icon name="send" size={15} />
					Cash out
				</a>
				<a
					href="/farm"
					class="pressable inline-flex items-center gap-1.5 rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-ink-600 hover:bg-ink-800"
				>
					<Icon name="sprout" size={15} />
					Add farm
				</a>
			</div>
		</div>

		<div class="relative mt-5 flex items-center gap-3">
			<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-800">
				<div
					class="grow-bar h-full rounded-full bg-gradient-to-r from-mint-600 to-mint-400"
					style="width: {Math.round((data.filledSlots / data.totalSlots) * 100)}%"
				></div>
			</div>
			<span class="num text-xs text-slate-500">{data.filledSlots}/{data.totalSlots} slots</span>
		</div>
	</section>

	<div class="stagger grid grid-cols-3 gap-2.5 sm:gap-3">
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-3.5">
			<div class="flex items-center justify-between">
				<p class="label text-[10px]">Per day</p>
				<Icon name="trend" size={13} class="text-mint-400/70" />
			</div>
			<p class="num mt-1 text-lg font-semibold sm:text-2xl">{money(data.dailyTotal)}</p>
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-3.5">
			<div class="flex items-center justify-between">
				<p class="label text-[10px]">Next payout</p>
				<Icon name="clock" size={13} class="text-slate-500" />
			</div>
			{#if data.nextPayoutAt}
				<Countdown target={data.nextPayoutAt} class="mt-1 block text-lg font-semibold sm:text-2xl" />
			{:else}
				<p class="num mt-1 text-lg font-semibold text-slate-600 sm:text-2xl">—</p>
			{/if}
		</div>
		<div class="rounded-2xl border border-ink-700 bg-ink-900 p-3.5">
			<div class="flex items-center justify-between">
				<p class="label text-[10px]">Credit</p>
				<a href="/wallet" class="text-slate-500 transition hover:text-mint-400" title="Top up">
					<Icon name="plus" size={13} />
				</a>
			</div>
			<p class="num mt-1 text-lg font-semibold sm:text-2xl">{money(credit)}</p>
		</div>
	</div>

	{#if empty}
		<section class="enter rounded-2xl border border-mint-500/25 bg-mint-500/[0.05] p-5">
			<div class="flex items-center gap-2">
				<span class="grid h-9 w-9 place-items-center rounded-lg bg-mint-500 text-ink-950">
					<Icon name="sprout" size={17} />
				</span>
				<div>
					<h2 class="text-lg leading-none">Plant your first farm</h2>
					<p class="num mt-1 text-sm text-slate-400">
						{money(data.starterPrice)} once → {money(data.starterDaily)} every day
					</p>
				</div>
			</div>

			<ol class="mt-4 space-y-2 text-sm text-slate-300">
				<li class="flex items-center gap-2.5">
					<span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink-800 text-[10px] font-bold text-slate-400">1</span>
					Top up your credit
				</li>
				<li class="flex items-center gap-2.5">
					<span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink-800 text-[10px] font-bold text-slate-400">2</span>
					Buy a Sprout farm
				</li>
				<li class="flex items-center gap-2.5">
					<span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink-800 text-[10px] font-bold text-slate-400">3</span>
					First {money(data.starterDaily)} lands 24h later
				</li>
			</ol>

			<a
				href="/farm"
				class="pressable mt-4 inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950 hover:bg-mint-400"
			>
				<Icon name="grid" size={15} />
				Open the farm grid
			</a>
		</section>
	{:else}
		<section class="enter rounded-2xl border border-ink-700 bg-ink-900">
			<div class="flex items-center justify-between border-b border-ink-800 px-4 py-3">
				<h2 class="flex items-center gap-2 text-base">
					<Icon name="sprout" size={15} class="text-mint-400" />
					Running farms
				</h2>
				<span class="num text-xs text-slate-500">{data.farms.length}</span>
			</div>
			<ul class="stagger divide-y divide-ink-800">
				{#each data.farms as farm}
					<li class="flex items-center justify-between gap-3 px-4 py-3">
						<div class="flex items-center gap-2.5">
							<span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-mint-500/10 text-mint-400">
								<Icon name="leaf" size={15} />
							</span>
							<div>
								<p class="text-sm font-medium capitalize">
									{farm.tier.toUpperCase()}
									<span class="num ml-1 text-xs text-slate-500">day {farm.day}/{farm.days}</span>
								</p>
								<p class="flex items-center gap-1 text-xs text-slate-500">
									<Icon name="clock" size={10} />
									{#if farm.nextPayoutAt}
										in <Countdown target={farm.nextPayoutAt} />
									{:else}
										settling
									{/if}
								</p>
							</div>
						</div>
						<p class="num shrink-0 text-sm font-semibold text-mint-400">
							{money(farm.daily)}<span class="text-[10px] font-normal text-slate-500">/d</span>
						</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<a
		href="/invite"
		class="pressable enter flex items-center justify-between gap-3 rounded-2xl border border-ink-700 bg-ink-900 p-4 hover:border-mint-500/40 hover:bg-ink-800/60"
	>
		<div class="flex items-center gap-3">
			<span class="grid h-9 w-9 place-items-center rounded-lg bg-ink-800 text-mint-400">
				<Icon name="users" size={17} />
			</span>
			<div>
				<p class="text-sm font-semibold">Invite a friend</p>
				<p class="text-xs text-slate-500">Earn {data.referralPercent} of every farm they buy.</p>
			</div>
		</div>
		<Icon name="chevron-right" size={16} class="text-slate-600" />
	</a>

	{#if canCashOut}
		<p
			class="enter-fade flex items-center gap-2 rounded-xl border border-mint-500/30 bg-mint-500/[0.07] px-4 py-2.5 text-sm text-mint-400"
		>
			<Icon name="check-circle" size={15} />
			{money(earned)} ready to cash out.
		</p>
	{:else if data.withdrawal.open}
		<p
			class="enter-fade flex items-center gap-2 rounded-xl border border-amber-450/30 bg-amber-450/[0.07] px-4 py-2.5 text-sm text-amber-450"
		>
			<Icon name="clock" size={15} />
			Payout of {money(data.withdrawal.open.amount)} in review.
		</p>
	{/if}
</div>
