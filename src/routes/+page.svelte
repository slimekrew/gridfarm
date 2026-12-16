<script lang="ts">
	import type { PageData } from './$types';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Brand from '#lib/components/Brand.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';

	let { data }: { data: PageData } = $props();

	/** Each tier is a growth stage — seed, sprout, leafy, harvest. */
	const stage: Record<string, 1 | 2 | 3 | 4> = { t1: 1, t2: 2, t3: 3, t4: 4 };

	/** Relative bar width per tier, drawn from the return over the full term. */
	const barWidth: Record<string, number> = { t1: 40, t2: 62, t3: 82, t4: 100 };

	const steps = [
		{ icon: 'sprout' as const, title: 'Choose a tier', body: 'Pick a farm from ₱200.' },
		{ icon: 'banknote' as const, title: 'Pay at checkout', body: 'One payment plants it for the full term.' },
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
					class="pressable inline-flex items-center gap-2 rounded-full bg-forest-700 px-5 py-2.5 font-semibold text-white shadow-[0_12px_24px_-14px_rgba(4,38,28,0.7)] hover:bg-forest-600"
				>
					Open app
					<Icon name="arrow-right" size={16} class="text-lime-400" />
				</a>
			{:else}
				<a href="/login" class="pressable rounded-full px-4 py-2 font-medium text-ink-600 hover:bg-card hover:text-ink-900">
					Log in
				</a>
				<a
					href="/register"
					class="pressable inline-flex items-center gap-2 rounded-full bg-forest-700 px-5 py-2.5 font-semibold text-white shadow-[0_12px_24px_-14px_rgba(4,38,28,0.7)] hover:bg-forest-600"
				>
					Get started
					<Icon name="arrow-right" size={16} class="text-lime-400" />
				</a>
			{/if}
		</nav>
	</header>

	<section class="mx-auto max-w-6xl px-5 pb-14 pt-4 sm:pt-8">
		<div class="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
			<div>
				<span
					class="enter inline-flex items-center gap-2 rounded-full border border-lime-500/60 bg-lime-200/70 px-3.5 py-1.5 text-xs font-bold tracking-wide text-forest-700"
				>
					<span class="h-1.5 w-1.5 rounded-full bg-forest-600"></span>
					{money(data.bonus)} ON SIGNUP
				</span>

				<h1 class="enter mt-5 text-[2.8rem] leading-[0.92] sm:text-6xl" style="--d:60ms">
					Plant a farm.<br />
					<span class="text-forest-600">Get paid daily.</span>
				</h1>

				<p class="enter mt-5 max-w-lg text-lg leading-relaxed text-ink-500" style="--d:120ms">
					Start at <span class="num font-semibold text-ink-900">{money(200)}</span>. It pays
					<span class="num font-semibold text-ink-900">{money(50)}</span> every 24 hours — cash out to GCash from
					<span class="num font-semibold text-ink-900">{money(data.withdraw.min)}</span>.
				</p>

				<div class="enter mt-7 flex flex-wrap items-center gap-3" style="--d:180ms">
					<a
						href="/register"
						class="pressable inline-flex items-center gap-2 rounded-full bg-forest-700 px-6 py-3.5 text-base font-bold text-white shadow-[0_18px_34px_-18px_rgba(4,38,28,0.8)] hover:bg-forest-600"
					>
						<Icon name="sparkles" size={17} class="text-lime-400" />
						Start with {money(data.bonus)}
					</a>
					<a
						href="#ladder"
						class="pressable inline-flex items-center gap-2 rounded-full border border-line-strong bg-card px-6 py-3.5 text-base font-semibold text-ink-900 hover:border-forest-400"
					>
						See tiers
						<Icon name="arrow-down" size={16} class="text-forest-600" />
					</a>
				</div>

				<dl class="enter mt-9 grid max-w-md grid-cols-3 gap-3" style="--d:240ms">
					<div class="rounded-2xl border border-line bg-card px-4 py-3">
						<dt class="label">From</dt>
						<dd class="num mt-1 text-xl font-semibold tracking-tight">{money(200)}</dd>
					</div>
					<div class="rounded-2xl border border-line bg-card px-4 py-3">
						<dt class="label">Daily</dt>
						<dd class="num mt-1 text-xl font-semibold tracking-tight text-forest-600">{money(data.tiers[1].daily)}</dd>
					</div>
					<div class="rounded-2xl border border-line bg-card px-4 py-3">
						<dt class="label">Invite</dt>
						<dd class="num mt-1 text-xl font-semibold tracking-tight">{data.referral}</dd>
					</div>
				</dl>
			</div>

			<div class="enter relative" style="--d:120ms">
				<div class="hero-card rounded-[34px] p-3 sm:p-4">
					<div class="rounded-[24px] bg-white p-3 sm:p-4">
						<img
							src="/illustrations/hero-garden.svg"
							alt="Illustration of a gardener tending plants"
							width="842"
							height="393"
							class="h-auto w-full"
							fetchpriority="high"
						/>
					</div>
					<div class="relative mt-3 flex items-center justify-between gap-3 rounded-2xl bg-white/95 p-3 pl-4 text-ink-900 mx-1 mb-1">
						<div class="flex items-center gap-2.5">
							<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200">
								<PlotStages stage={2} size={26} />
							</span>
							<div>
								<p class="text-xs font-semibold text-ink-400">Grower field</p>
								<p class="num text-sm font-bold">{money(225)} <span class="text-xs font-medium text-ink-400">/ day</span></p>
							</div>
						</div>
						<span class="num rounded-full bg-forest-700 px-3 py-1 text-xs font-bold text-white">24h</span>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section id="ladder" class="scroll-mt-6 border-y border-line bg-card/60">
		<div class="mx-auto max-w-6xl px-5 py-14">
			<div class="flex flex-wrap items-end justify-between gap-3">
				<div>
					<p class="label">The ladder</p>
					<h2 class="mt-1 text-3xl">Four tiers</h2>
				</div>
				<p class="text-sm text-ink-500">Same 24-hour clock on every one.</p>
			</div>

			<div class="stagger mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
				{#each data.tiers as tier, i}
					{@const featured = i === 1}
					<div
						class="card relative flex flex-col rounded-[24px] p-5 {featured
							? 'hero-card border border-white/10'
							: 'border border-line bg-card shadow-[0_14px_30px_-24px_rgba(4,38,28,0.45)] hover:border-line-strong'}"
					>
						{#if featured}
							<span
								class="absolute -top-2.5 left-5 rounded-full bg-lime-400 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest-900"
							>
								Popular
							</span>
						{/if}

						<div class="flex items-center gap-2.5">
							<span
								class="grid h-10 w-10 place-items-center rounded-xl {featured ? 'bg-white/15' : 'bg-tray'}"
							>
								<PlotStages stage={stage[tier.id]} size={28} />
							</span>
							<h3 class="text-lg leading-none {featured ? 'text-white' : ''}">{tier.name}</h3>
						</div>

						<p class="num mt-5 text-3xl font-semibold tracking-tight {featured ? 'text-white' : 'text-ink-950'}">
							{money(tier.price)}
						</p>
						<p class="num mt-1 text-sm font-semibold {featured ? 'text-lime-400' : 'text-forest-600'}">
							{money(tier.daily)} / day
						</p>

						<!-- Growth bar: filled portion is the multiple over the term, rest hatched -->
						<div class="mt-5">
							<div class="flex h-2.5 overflow-hidden rounded-full {featured ? 'bg-white/10' : 'bg-tray'}">
								<span
									class="grow-bar block rounded-full {featured ? 'bg-lime-400' : 'bg-forest-500'}"
									style="width: {barWidth[tier.id]}%"
								></span>
							</div>
							<div class="num mt-1.5 flex items-center justify-between text-[11px] {featured ? 'text-white/70' : 'text-ink-400'}">
								<span>{tier.days}d term</span>
								<span>{tier.slots} slots</span>
							</div>
						</div>

						<div class="num mt-4 flex items-center justify-between text-xs {featured ? 'text-white/70' : 'text-ink-400'}">
							<span>{money(tier.total)} total</span>
							<span>{tier.slots} slots</span>
						</div>

						<a
							href={data.signedIn ? '/farm' : '/register'}
							class="pressable mt-4 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold {featured
								? 'bg-lime-400 text-forest-900 hover:bg-lime-300'
								: 'bg-forest-700 text-white hover:bg-forest-600'}"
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
		<div class="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr]">
			<div class="enter order-2 rounded-[28px] border border-line bg-card p-4 shadow-[0_16px_36px_-26px_rgba(4,38,28,0.4)] lg:order-1">
				<img
					src="/illustrations/payments.svg"
					alt="Illustration of a person paying with a card"
					width="720"
					height="480"
					class="h-auto w-full"
					loading="lazy"
					decoding="async"
				/>
			</div>

			<div class="order-1 lg:order-2">
				<h2 class="text-2xl sm:text-3xl">Three steps, then it runs</h2>
				<ol class="mt-5 space-y-0">
					{#each steps as step, i}
						<li class="flex gap-3">
							<span class="flex flex-col items-center">
								<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-card text-forest-600">
									<Icon name={step.icon} size={18} />
								</span>
								{#if i < steps.length - 1}
									<span class="my-1 w-px flex-1 bg-line"></span>
								{/if}
							</span>
							<div class="min-w-0 pb-6">
								<h3 class="text-base leading-none">{step.title}</h3>
								<p class="mt-1.5 text-sm text-ink-500">{step.body}</p>
							</div>
						</li>
					{/each}
				</ol>
			</div>
		</div>

		<a
			href="/register"
			class="pressable enter mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] hero-card p-5 hover:brightness-105"
		>
			<div class="flex items-center gap-3.5">
				<span class="grid h-11 w-11 place-items-center rounded-2xl bg-lime-400 text-forest-900">
					<Icon name="users" size={19} />
				</span>
				<div>
					<p class="font-semibold text-white">Invite and earn {data.referral}</p>
					<p class="text-sm text-white/70">Every farm your friends buy pays you a cut.</p>
				</div>
			</div>
			<Icon name="arrow-right" size={20} class="text-lime-400" />
		</a>
	</section>

	<footer class="border-t border-line">
		<div
			class="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs text-ink-400 sm:flex-row sm:items-center sm:justify-between"
		>
			<Brand size="sm" />
			<p class="num">Fixed daily output per tier. Totals shown over the full term.</p>
			<p>Illustrations: unDraw · Crop emoji: Twemoji (CC-BY 4.0)</p>
		</div>
	</footer>
</div>
