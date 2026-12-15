<script lang="ts">
	import type { PageData } from './$types';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Brand from '#lib/components/Brand.svelte';
	import FarmArt from '#lib/components/FarmArt.svelte';
	import FarmerArt from '#lib/components/FarmerArt.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';

	let { data }: { data: PageData } = $props();

	/** Each tier is a growth stage — seed, sprout, leafy, harvest. */
	const stage: Record<string, 1 | 2 | 3 | 4> = { t1: 1, t2: 2, t3: 3, t4: 4 };

	const steps = [
		{ icon: 'bank' as const, title: 'Top up', body: 'Fund your credit from ₱200.' },
		{ icon: 'plant' as const, title: 'Plant', body: 'Pick a tier. It pays every 24 hours.' },
		{ icon: 'send' as const, title: 'Cash out', body: 'From ₱100 to your GCash.' }
	];
</script>

<svelte:head>
	<title>EarnValley — plant a farm, cash out every day after</title>
	<meta
		name="description"
		content="Buy a farm from ₱200. It pays a fixed amount every 24 hours for 30 or 60 days. Cash out to GCash from ₱100."
	/>
</svelte:head>

<div class="min-h-dvh">
	<header class="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
		<Brand />
		<nav class="flex items-center gap-2 text-sm">
			{#if data.signedIn}
				<a
					href="/dashboard"
					class="pressable inline-flex items-center gap-2 rounded-xl bg-mint-500 px-4 py-2.5 font-semibold text-ink-950 hover:bg-mint-400"
				>
					Open app
					<Icon name="arrow-right" size={16} />
				</a>
			{:else}
				<a
					href="/login"
					class="pressable rounded-lg px-3 py-2 text-moss-300 hover:text-white"
				>
					Log in
				</a>
				<a
					href="/register"
					class="pressable inline-flex items-center gap-2 rounded-xl bg-mint-500 px-4 py-2.5 font-semibold text-ink-950 hover:bg-mint-400"
				>
					Get started
					<Icon name="arrow-right" size={16} />
				</a>
			{/if}
		</nav>
	</header>

	<section class="mx-auto max-w-6xl px-5 pb-14 pt-6 sm:pt-10">
		<div class="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
			<div>
				<span
					class="enter inline-flex items-center gap-2 rounded-full border border-mint-500/30 bg-mint-500/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-mint-400"
				>
					<span class="ring-pulse h-1.5 w-1.5 rounded-full bg-mint-400"></span>
					{money(data.bonus)} ON SIGNUP
				</span>

				<h1 class="enter mt-5 text-[2.7rem] leading-[0.95] sm:text-6xl" style="--d:60ms">
					Plant a farm.<br />
					<span class="text-mint-400">Get paid daily.</span>
				</h1>

				<p class="enter mt-5 max-w-lg text-lg leading-relaxed text-moss-400" style="--d:120ms">
					Start at <span class="num font-medium text-moss-200">{money(200)}</span>. It pays
					<span class="num font-medium text-moss-200">{money(50)}</span> every 24 hours — cash out to GCash from
					<span class="num font-medium text-moss-200">{money(data.withdraw.min)}</span>.
				</p>

				<div class="enter mt-7 flex flex-wrap items-center gap-3" style="--d:180ms">
					<a
						href="/register"
						class="pressable inline-flex items-center gap-2 rounded-xl bg-mint-500 px-6 py-3 text-base font-bold text-ink-950 shadow-[0_16px_40px_-18px] shadow-mint-500 hover:bg-mint-400"
					>
						<Icon name="sparkles" size={17} />
						Start with {money(data.bonus)}
					</a>
					<a
						href="#ladder"
						class="pressable inline-flex items-center gap-2 rounded-xl border border-ink-600 px-6 py-3 text-base font-semibold text-moss-200 hover:bg-ink-800"
					>
						See tiers
						<Icon name="arrow-down" size={16} />
					</a>
				</div>

				<dl class="enter mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-ink-700 pt-5" style="--d:240ms">
					<div>
						<dt class="label">From</dt>
						<dd class="num mt-1 text-xl font-semibold tracking-tight">{money(200)}</dd>
					</div>
					<div>
						<dt class="label">Payout</dt>
						<dd class="num mt-1 text-xl font-semibold tracking-tight text-mint-400">{money(data.tiers[1].daily)}</dd>
					</div>
					<div>
						<dt class="label">Invite</dt>
						<dd class="num mt-1 text-xl font-semibold tracking-tight">{data.referral}</dd>
					</div>
				</dl>
			</div>

			<div class="enter relative" style="--d:120ms">
				<FarmArt class="w-full max-w-md mx-auto" />
			</div>
		</div>
	</section>

	<section id="ladder" class="border-y border-ink-800 bg-ink-900/40">
		<div class="mx-auto max-w-6xl px-5 py-14">
			<div class="flex flex-wrap items-end justify-between gap-3">
				<h2 class="text-3xl">Four tiers</h2>
				<p class="text-sm text-moss-400">Same 24-hour clock on every one.</p>
			</div>

			<div class="stagger mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
				{#each data.tiers as tier, i}
					<div
						class="card relative flex flex-col rounded-[20px] border p-5 {i === 1
							? 'border-mint-500/50 bg-mint-500/[0.06]'
							: 'border-ink-700 bg-ink-900'}"
					>
						{#if i === 1}
							<span
								class="absolute -top-2.5 left-5 rounded-full bg-mint-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-950"
							>
								Popular
							</span>
						{/if}

						<div class="flex items-center gap-2">
							<span
								class="grid h-8 w-8 place-items-center rounded-lg {i === 1
									? 'bg-mint-500 text-ink-950'
									: 'bg-ink-800 text-mint-400'}"
							>
								<PlotStages stage={stage[tier.id]} size={18} toned="currentColor" />
							</span>
							<h3 class="text-lg leading-none">{tier.name}</h3>
						</div>

						<p class="num mt-4 text-3xl font-semibold tracking-tight">{money(tier.price)}</p>
						<p class="num mt-1 text-sm font-medium text-mint-400">{money(tier.daily)} / day</p>

						<div class="mt-4 flex items-center justify-between border-t border-ink-700 pt-3 text-xs">
							<span class="num text-moss-500">{money(tier.total)} total</span>
							<span class="num text-moss-500">{tier.days}d · {tier.multiple}×</span>
						</div>

						<a
							href={data.signedIn ? '/farm' : '/register'}
							class="pressable mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold {i === 1
								? 'bg-mint-500 text-ink-950 hover:bg-mint-400'
								: 'border border-ink-600 text-moss-200 hover:bg-ink-800'}"
						>
							Plant
							<Icon name="arrow-right" size={14} />
						</a>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<section class="mx-auto max-w-6xl px-5 py-14">
		<div class="grid items-center gap-8 lg:grid-cols-[0.85fr_1.15fr]">
			<div class="enter order-2 lg:order-1">
				<FarmerArt class="w-full max-w-sm mx-auto" />
			</div>

			<div class="order-1 lg:order-2">
				<h2 class="text-2xl sm:text-3xl">Three steps, then it runs</h2>
				<ol class="mt-5 space-y-0">
					{#each steps as step, i}
						<li class="flex gap-3">
							<span class="flex flex-col items-center">
								<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint-500/10 text-mint-400">
									<Icon name={step.icon} size={17} />
								</span>
								{#if i < steps.length - 1}
									<span class="my-1 w-px flex-1 bg-ink-700"></span>
								{/if}
							</span>
							<div class="min-w-0 pb-5">
								<h3 class="text-base leading-none">{step.title}</h3>
								<p class="mt-1.5 text-sm text-moss-400">{step.body}</p>
							</div>
						</li>
					{/each}
				</ol>
			</div>
		</div>

		<a
			href="/register"
			class="pressable enter mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-mint-500/30 bg-mint-500/[0.06] p-5 hover:border-mint-500/60"
		>
			<div class="flex items-center gap-3">
				<span class="grid h-9 w-9 place-items-center rounded-lg bg-mint-500 text-ink-950">
					<Icon name="users" size={17} />
				</span>
				<div>
					<p class="font-semibold">Invite and earn {data.referral}</p>
					<p class="text-sm text-moss-400">Every farm your friends buy pays you a cut.</p>
				</div>
			</div>
			<Icon name="arrow-right" size={18} class="text-mint-400" />
		</a>
	</section>

	<footer class="border-t border-ink-800">
		<div
			class="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs text-moss-500 sm:flex-row sm:items-center sm:justify-between"
		>
			<Brand size="sm" />
			<p class="num">Fixed daily output per tier. Totals shown over the full term.</p>
		</div>
	</footer>
</div>
