<script lang="ts">
	import type { PageData } from './$types';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Countdown from '#lib/components/Countdown.svelte';
	import FarmerArt from '#lib/components/FarmerArt.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';

	let { data }: { data: PageData } = $props();

	const account = $derived(data.account);
	const earned = $derived(account?.earned ?? 0);
	const credit = $derived(account?.credit ?? 0);
	const liquid = $derived(earned + credit);
	const canCashOut = $derived(liquid >= data.withdrawMin && data.withdrawal.canRequest && data.withdrawal.hasFarm);
	const empty = $derived(data.farms.length === 0);

	const stage = { t1: 1, t2: 2, t3: 3, t4: 4 } as const;
</script>

<svelte:head>
	<title>Home — EarnValley</title>
</svelte:head>

<div class="space-y-4">
	<!-- Earned is the headline; top-up credit stays in the header where it can't compete. -->
	<section class="enter lit relative overflow-hidden rounded-[20px] border border-ink-700 bg-ink-900">
		<div
			class="pointer-events-none absolute inset-y-0 right-0 hidden w-[52%] items-center justify-end sm:flex"
		>
			<FarmerArt class="h-full w-full translate-x-2 translate-y-2 opacity-90" />
		</div>
		<div
			class="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-mint-500/10 blur-2xl"
		></div>

		<div class="relative p-5 sm:max-w-[58%] sm:p-6">
			<p class="label flex items-center gap-1.5">
				<Icon name="coins" size={11} class="text-mint-400/80" />
				Earned from farms
			</p>
			<p class="num mt-1.5 text-4xl font-semibold tracking-tight text-mint-400 sm:text-5xl">
				{money(earned)}
			</p>
			<p class="num mt-1.5 text-sm text-moss-400">
				{money(account?.lifetimeEarned ?? 0)} all time · cash out from {money(data.withdrawMin)}
			</p>

			<div class="mt-4 flex flex-wrap gap-2">
				<a
					href="/wallet"
					class="pressable inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950 hover:bg-mint-400"
				>
					<Icon name="send" size={15} />
					Cash out
				</a>
				<a
					href="/farm"
					class="pressable inline-flex items-center gap-1.5 rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-moss-200 hover:bg-ink-800"
				>
					<Icon name="sprout" size={15} />
					Add farm
				</a>
			</div>

			<div class="mt-5 flex items-center gap-3">
				<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-800">
					<div
						class="grow-bar h-full rounded-full bg-gradient-to-r from-mint-600 to-mint-400"
						style="width: {Math.round((data.filledSlots / data.totalSlots) * 100)}%"
					></div>
				</div>
				<span class="num text-xs text-moss-400">{data.filledSlots}/{data.totalSlots} slots</span>
			</div>
		</div>

		<!-- Compact art band on phones, where the side illustration would crowd the number. -->
		<FarmerArt class="block h-24 w-full sm:hidden" mood="earned" />
	</section>

	<!-- Two figures, not three. Credit lives in the header; a third copy is clutter. -->
	<div class="stagger grid grid-cols-2 gap-2.5 sm:gap-3">
		<div class="panel lit p-3.5">
			<div class="flex items-center justify-between">
				<p class="label text-[10px]">Per day</p>
				<Icon name="sun" size={13} class={data.dailyTotal > 0 ? 'text-gold-400/80' : 'text-moss-600'} />
			</div>
			<p class="num mt-1 text-xl font-semibold sm:text-2xl">{money(data.dailyTotal)}</p>
		</div>
		<div class="panel lit p-3.5">
			<div class="flex items-center justify-between">
				<p class="label text-[10px]">Next payout</p>
				<Icon name="clock" size={13} class="text-moss-500" />
			</div>
			{#if data.nextPayoutAt}
				<Countdown target={data.nextPayoutAt} class="mt-1 block text-xl font-semibold sm:text-2xl" />
			{:else}
				<p class="num mt-1 text-xl font-semibold text-moss-500 sm:text-2xl">—</p>
			{/if}
		</div>
	</div>

	{#if empty}
		<section class="enter lit relative overflow-hidden rounded-[20px] border border-mint-500/25 bg-mint-500/[0.05]">
			<div class="p-5">
				<div class="flex items-start gap-3">
					<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-500 text-ink-950">
						<Icon name="sprout" size={19} />
					</span>
					<div>
						<h2 class="text-lg leading-tight">Plant your first farm</h2>
						<p class="num mt-1 text-sm text-moss-400">
							{money(data.starterPrice)} once → {money(data.starterDaily)} every day
						</p>
					</div>
				</div>

				<!-- Steps carry a state, not three identical boxes. -->
				<ol class="mt-4 space-y-0 text-sm">
					<li class="flex items-start gap-3">
						<span class="flex flex-col items-center">
							<span class="grid h-6 w-6 place-items-center rounded-full bg-mint-500/15 text-[11px] font-bold text-mint-400 ring-1 ring-mint-500/40">1</span>
							<span class="h-5 w-px bg-ink-600"></span>
						</span>
						<span class="pt-0.5 text-moss-200">Top up credit — or use your ₱50 signup cash</span>
					</li>
					<li class="flex items-start gap-3">
						<span class="flex flex-col items-center">
							<span class="grid h-6 w-6 place-items-center rounded-full bg-ink-800 text-[11px] font-bold text-moss-400">2</span>
							<span class="h-5 w-px bg-ink-800"></span>
						</span>
						<span class="pt-0.5 text-moss-400">Buy a Sprout farm</span>
					</li>
					<li class="flex items-start gap-3">
						<span class="flex flex-col items-center">
							<span class="grid h-6 w-6 place-items-center rounded-full bg-ink-800 text-[11px] font-bold text-moss-400">3</span>
						</span>
						<span class="pt-0.5 text-moss-400">First {money(data.starterDaily)} lands 24h later</span>
					</li>
				</ol>

				<a
					href="/farm"
					class="pressable mt-4 inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950 hover:bg-mint-400"
				>
					<Icon name="grid" size={15} />
					Open the farm grid
				</a>
			</div>
		</section>
	{:else}
		<section class="enter panel overflow-hidden">
			<div class="flex items-center justify-between border-b border-ink-800 px-4 py-3">
				<h2 class="flex items-center gap-2 text-base">
					<Icon name="tractor" size={15} class="text-mint-400" />
					Running farms
				</h2>
				<span class="num text-xs text-moss-500">{data.farms.length}</span>
			</div>
			<ul class="stagger divide-y divide-ink-800">
				{#each data.farms as farm}
					{@const progress = Math.min(100, Math.round((farm.day / farm.days) * 100))}
					<li class="flex items-center justify-between gap-3 px-4 py-3">
						<div class="flex min-w-0 items-center gap-2.5">
							<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint-500/10 text-mint-400">
								<PlotStages stage={stage[farm.tier]} size={22} toned="currentColor" />
							</span>
							<div class="min-w-0">
								<p class="text-sm font-medium capitalize">
									{farm.tier.toUpperCase()}
									<span class="num ml-1 text-xs text-moss-500">day {farm.day}/{farm.days}</span>
								</p>
								<p class="flex items-center gap-1 text-xs text-moss-500">
									<Icon name="clock" size={10} />
									{#if farm.nextPayoutAt}
										in <Countdown target={farm.nextPayoutAt} />
									{:else}
										settling
									{/if}
								</p>
								<div class="mt-1.5 h-1 w-full max-w-40 overflow-hidden rounded-full bg-ink-800">
									<div class="grow-bar h-full rounded-full bg-mint-500/70" style="width: {progress}%"></div>
								</div>
							</div>
						</div>
						<p class="num shrink-0 text-sm font-semibold text-mint-400">
							{money(farm.daily)}<span class="text-[10px] font-normal text-moss-500">/d</span>
						</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<a
		href="/invite"
		class="pressable enter panel card flex items-center justify-between gap-3 p-4 hover:border-mint-500/40"
	>
		<div class="flex items-center gap-3">
			<span class="grid h-9 w-9 place-items-center rounded-lg bg-ink-800 text-mint-400">
				<Icon name="users" size={17} />
			</span>
			<div>
				<p class="text-sm font-semibold">Invite a friend</p>
				<p class="text-xs text-moss-500">Earn {data.referralPercent} of every farm they buy.</p>
			</div>
		</div>
		<Icon name="chevron-right" size={16} class="text-moss-600" />
	</a>

	{#if canCashOut}
		<a
			href="/wallet"
			class="enter-fade flex items-center gap-2 rounded-xl border border-mint-500/30 bg-mint-500/[0.07] px-4 py-2.5 text-sm text-mint-400 hover:bg-mint-500/[0.11]"
		>
			<Icon name="check-circle" size={15} />
			{money(liquid)} ready to cash out
		</a>
	{:else if data.withdrawal.open}
		<p
			class="enter-fade flex items-center gap-2 rounded-xl border border-amber-450/30 bg-amber-450/[0.07] px-4 py-2.5 text-sm text-amber-450"
		>
			<Icon name="clock" size={15} />
			Payout of {money(data.withdrawal.open.amount)} in review · from {data.withdrawal.open.source}
		</p>
	{/if}
</div>
