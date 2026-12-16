<script lang="ts">
	import type { PageData } from './$types';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Countdown from '#lib/components/Countdown.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';
	import PopupDialog from '#lib/components/PopupDialog.svelte';
	import { toast } from '#lib/toast.svelte';

	let { data }: { data: PageData } = $props();

	function guardCashOut(event: MouseEvent) {
		const hasFarm = data.withdrawal.hasFarm;
		const enough = earned >= data.withdrawMin;
		if (hasFarm && enough) return;
		event.preventDefault();
		const message =
			!hasFarm && !enough
				? `Please plant a farm first and earn at least ${money(data.withdrawMin)} to withdraw.`
				: !enough
					? `You need at least ${money(data.withdrawMin)} earned to withdraw.`
					: 'Please plant a farm first to withdraw.';
		toast('error', message);
	}

	const account = $derived(data.account);
	const earned = $derived(account?.earned ?? 0);
	const canCashOut = $derived(earned >= data.withdrawMin && data.withdrawal.canRequest && data.withdrawal.hasFarm);
	const empty = $derived(data.farms.length === 0);

	const stage = { t1: 1, t2: 2, t3: 3, t4: 4 } as const;

	const tiles = $derived([
		{ href: '/farm', label: 'Farm', icon: 'sprout' as const },
		{ href: '/wallet', label: 'Wallet', icon: 'wallet' as const },
		{ href: '/invite', label: 'Invite', icon: 'users' as const },
		{ href: '/wallet', label: 'Cash out', icon: 'send' as const }
	]);
</script>

<svelte:head>
	<title>Home — EarnValley</title>
</svelte:head>

<PopupDialog popup={data.popup} />

<h1 class="sr-only">Dashboard</h1>

<div class="space-y-4">
	<!-- The one dark anchor: earned headline, actions, slot progress. -->
	<section class="enter hero-card relative overflow-hidden rounded-[22px]">
		<div class="pointer-events-none absolute inset-y-0 right-0 hidden w-[44%] items-center justify-center p-4 sm:flex">
			<div class="flex h-full max-h-44 w-full items-center justify-center rounded-xl bg-white/95 p-3 shadow-[0_18px_30px_-18px_rgba(4,38,28,0.6)]">
				<img
					src="/illustrations/growing.svg"
					alt=""
					width="320"
					height="120"
					class="h-full w-full object-contain"
					fetchpriority="high"
				/>
			</div>
		</div>

		<div class="relative p-5 sm:max-w-[58%] sm:p-6">
			<p class="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-white/65">
				<Icon name="coins" size={12} class="text-lime-400" />
				Earned from farms
			</p>
			<p class="num mt-1.5 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
				{money(earned)}
			</p>
			<p class="num mt-1.5 text-sm text-white/65">
				{money(account?.lifetimeEarned ?? 0)} all time
			</p>

			<div class="mt-5 flex flex-wrap gap-2">
				<a
					href="/wallet"
					onclick={guardCashOut}
					class="pressable inline-flex items-center gap-1.5 rounded-full bg-lime-400 px-4 py-2.5 text-sm font-bold text-forest-900 hover:bg-lime-300"
				>
					<Icon name="send" size={15} />
					Cash out
				</a>
				<a
					href="/farm"
					class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
				>
					<Icon name="sprout" size={15} class="text-lime-400" />
					Add farm
				</a>
			</div>

			<div class="mt-5 flex items-center gap-3">
				<div class="hatch-light h-2 flex-1 overflow-hidden rounded-full bg-white/10">
					<div
						class="grow-bar h-full rounded-full bg-lime-400"
						style="width: {Math.round((data.filledSlots / data.totalSlots) * 100)}%"
					></div>
				</div>
				<span class="num text-xs font-medium text-white/70">{data.filledSlots}/{data.totalSlots} slots</span>
			</div>
		</div>
	</section>

	<!-- Two figures: daily output and next payout. -->
	<div class="stagger grid grid-cols-2 gap-3">
		<div class="panel p-4">
			<div class="flex items-center justify-between">
				<p class="label">Per day</p>
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-honey-100 text-honey-500">
					<Icon name="sun" size={14} />
				</span>
			</div>
			<p class="num mt-1.5 text-2xl font-semibold tracking-tight">{money(data.dailyTotal)}</p>
		</div>
		<div class="panel p-4">
			<div class="flex items-center justify-between">
				<p class="label">Next payout</p>
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-forest-100 text-forest-600">
					<Icon name="clock" size={14} />
				</span>
			</div>
			{#if data.nextPayoutAt}
				<Countdown target={data.nextPayoutAt} class="mt-1.5 block text-2xl font-semibold tracking-tight" />
			{:else}
				<p class="num mt-1.5 text-2xl font-semibold text-ink-300">—</p>
			{/if}
		</div>
	</div>

	<!-- Category tiles, four soft squares on white. -->
	<nav class="enter panel grid gap-1 p-2 {data.user.isAdmin ? 'grid-cols-4' : 'grid-cols-4'}" aria-label="Shortcuts">
		{#each tiles as tile}
			<a
				href={tile.href}
				onclick={tile.label === 'Cash out' ? guardCashOut : undefined}
				class="pressable flex flex-col items-center gap-2 rounded-xl px-2 py-3 text-ink-700 hover:bg-tray"
			>
				<span class="grid h-11 w-11 place-items-center rounded-xl bg-tray text-forest-600">
					<Icon name={tile.icon} size={20} />
				</span>
				<span class="text-xs font-semibold">{tile.label}</span>
			</a>
		{/each}
	</nav>

	{#if empty}
		<section class="enter panel relative overflow-hidden p-5">
			<div class="flex items-start gap-3.5">
				<span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-lime-200 text-forest-700">
					<Icon name="sprout" size={20} />
				</span>
				<div>
					<h2 class="text-lg leading-tight">Plant your first farm</h2>
					<p class="num mt-1 text-sm text-ink-500">
						{money(data.starterPrice)} once → {money(data.starterDaily)} every day
					</p>
				</div>
			</div>

			<ol class="mt-4 space-y-0 text-sm">
				<li class="flex items-start gap-3">
					<span class="flex flex-col items-center">
						<span class="num grid h-6 w-6 place-items-center rounded-full bg-forest-600 text-[11px] font-bold text-white">1</span>
						<span class="h-5 w-px bg-line"></span>
					</span>
					<span class="pt-0.5 text-ink-700">Pick a farm tier and pay at checkout</span>
				</li>
				<li class="flex items-start gap-3">
					<span class="flex flex-col items-center">
						<span class="num grid h-6 w-6 place-items-center rounded-full bg-tray text-[11px] font-bold text-ink-500 ring-1 ring-line">2</span>
						<span class="h-5 w-px bg-line"></span>
					</span>
					<span class="pt-0.5 text-ink-500">Buy a Sprout farm</span>
				</li>
				<li class="flex items-start gap-3">
					<span class="flex flex-col items-center">
						<span class="num grid h-6 w-6 place-items-center rounded-full bg-tray text-[11px] font-bold text-ink-500 ring-1 ring-line">3</span>
					</span>
					<span class="pt-0.5 text-ink-500">First {money(data.starterDaily)} lands 24h later</span>
				</li>
			</ol>

			<a
				href="/farm"
				class="pressable mt-4 inline-flex items-center gap-1.5 rounded-full bg-forest-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-600"
			>
				<Icon name="grid" size={15} class="text-lime-400" />
				Open the farm grid
			</a>
		</section>
	{:else}
		<section class="enter panel overflow-hidden">
			<div class="flex items-center justify-between border-b border-line px-4 py-3.5">
				<h2 class="flex items-center gap-2 text-base">
					<span class="grid h-7 w-7 place-items-center rounded-lg bg-lime-200 text-forest-700">
						<Icon name="tractor" size={15} />
					</span>
					Running farms
				</h2>
				<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">{data.farms.length}</span>
			</div>
			<ul class="stagger divide-y divide-line">
				{#each data.farms as farm}
					{@const progress = Math.min(100, Math.round((farm.day / farm.days) * 100))}
					<li class="flex items-center justify-between gap-3 px-4 py-3.5">
						<div class="flex min-w-0 items-center gap-3">
							<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-tray">
								<PlotStages stage={stage[farm.tier]} size={26} />
							</span>
							<div class="min-w-0">
								<p class="text-sm font-semibold capitalize">
									{farm.tier.toUpperCase()}
									<span class="num ml-1 text-xs font-normal text-ink-400">day {farm.day}/{farm.days}</span>
								</p>
								<p class="flex items-center gap-1 text-xs text-ink-400">
									<Icon name="clock" size={10} />
									{#if farm.nextPayoutAt}
										in <Countdown target={farm.nextPayoutAt} />
									{:else}
										settling
									{/if}
								</p>
								<div class="hatch mt-2 h-2 w-full max-w-44 overflow-hidden rounded-full bg-tray">
									<div class="grow-bar h-full rounded-full bg-lime-500" style="width: {progress}%"></div>
								</div>
							</div>
						</div>
						<p class="num shrink-0 text-right text-sm font-semibold text-forest-600">
							{money(farm.daily)}<span class="text-[10px] font-normal text-ink-400">/d</span>
						</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<a
		href="/invite"
		class="pressable enter panel card flex items-center justify-between gap-3 p-4 hover:border-forest-300"
	>
		<div class="flex items-center gap-3">
			<span class="grid h-10 w-10 place-items-center rounded-xl bg-honey-100 text-honey-600">
				<Icon name="users" size={18} />
			</span>
			<div>
				<p class="text-sm font-semibold">Invite a friend</p>
				<p class="text-xs text-ink-400">Earn {data.referralPercent} of every farm they buy.</p>
			</div>
		</div>
		<Icon name="chevron-right" size={17} class="text-ink-300" />
	</a>

	{#if canCashOut}
		<a
			href="/wallet"
			class="enter-fade flex items-center gap-2 rounded-xl border border-forest-200 bg-forest-100 px-4 py-3 text-sm font-semibold text-forest-700 hover:border-forest-300"
		>
			<Icon name="check-circle" size={16} />
			{money(earned)} ready to cash out
		</a>
	{:else if data.withdrawal.open.length > 0}
		<p
			class="enter-fade flex items-center gap-2 rounded-xl border border-honey-300 bg-honey-100 px-4 py-3 text-sm font-semibold text-honey-600"
		>
			<Icon name="clock" size={16} />
			Payout of {money(data.withdrawal.open[0].amount)} in review · from {data.withdrawal.open[0].source}{#if data.withdrawal.open.length > 1} · +{data.withdrawal.open.length - 1} more{/if}
		</p>
	{/if}
</div>
