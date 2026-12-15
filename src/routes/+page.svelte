<script lang="ts">
	import type { PageData } from './$types';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Brand from '#lib/components/Brand.svelte';

	let { data }: { data: PageData } = $props();

	const steps = [
		{
			n: 1,
			icon: 'wallet' as const,
			title: 'Top up',
			body: 'Fund your wallet from ₱200. GCash, Maya, or bank transfer.'
		},
		{
			n: 2,
			icon: 'sprout' as const,
			title: 'Plant a farm',
			body: 'Pick a tier. Each farm pays a fixed amount every single day.'
		},
		{
			n: 3,
			icon: 'banknote' as const,
			title: 'Cash out',
			body: 'Payouts clear from day two. Every other day after that.'
		}
	];

	const tierIcon: Record<string, 'sprout' | 'leaf' | 'layers' | 'sparkles'> = {
		t1: 'sprout',
		t2: 'leaf',
		t3: 'layers',
		t4: 'sparkles'
	};

	const dayRows = [
		{ day: 'Day 0', what: 'Register, top up, plant a farm', cashable: 'no', tone: 'muted' },
		{ day: 'Day 1', what: 'First day of production accrues', cashable: 'no — settles overnight', tone: 'muted' },
		{ day: 'Day 2', what: 'Settlement lands, payout window opens', cashable: 'yes', tone: 'live' },
		{ day: '+2', what: 'Next payout, one order in flight at a time', cashable: 'yes', tone: 'plain' }
	];
</script>

<svelte:head>
	<title>EarnValley — plant a farm, cash out every other day</title>
</svelte:head>

<div class="min-h-dvh">
	<header class="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
		<Brand />
		<nav class="flex items-center gap-2 text-sm">
			{#if data.signedIn}
				<a
					href="/dashboard"
					class="inline-flex items-center gap-2 rounded-xl bg-mint-500 px-4 py-2.5 font-semibold text-ink-950 transition hover:bg-mint-400"
				>
					Open app
					<Icon name="arrow-right" size={16} />
				</a>
			{:else}
				<a href="/login" class="rounded-lg px-3 py-2 text-slate-300 transition hover:text-white">Log in</a>
				<a
					href="/register"
					class="inline-flex items-center gap-2 rounded-xl bg-mint-500 px-4 py-2.5 font-semibold text-ink-950 transition hover:bg-mint-400"
				>
					Get started
					<Icon name="arrow-right" size={16} />
				</a>
			{/if}
		</nav>
	</header>

	<section class="mx-auto max-w-6xl px-5 pt-10 pb-16">
		<div class="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-center">
			<div>
				<div
					class="inline-flex items-center gap-2 rounded-full border border-mint-500/30 bg-mint-500/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-mint-400"
				>
					<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400"></span>
					PAYOUT WINDOWS OPEN 09:00 AND 21:00
				</div>

				<h1 class="mt-5 text-[2.6rem] leading-[0.98] sm:text-6xl">
					Plant a farm.<br />
					<span class="text-mint-400">Get paid every day.</span>
				</h1>

				<p class="mt-5 max-w-xl text-lg leading-relaxed text-slate-400">
					Four tiers, fixed daily output, sixty days of production. Start at
					<span class="num font-medium text-slate-200">{money(200)}</span> and cash out from day two — no lockup,
					no waiting for a cycle to mature.
				</p>

				<div class="mt-7 flex flex-wrap items-center gap-3">
					<a
						href="/register"
						class="inline-flex items-center gap-2 rounded-xl bg-mint-500 px-6 py-3 text-base font-bold text-ink-950 shadow-[0_10px_30px_-14px] shadow-mint-500 transition hover:bg-mint-400"
					>
						<Icon name="sparkles" size={18} />
						Create account — <span class="num">{money(100)}</span> bonus
					</a>
					<a
						href="#ladder"
						class="inline-flex items-center gap-2 rounded-xl border border-ink-600 px-6 py-3 text-base font-semibold text-slate-200 transition hover:border-ink-600/80 hover:bg-ink-800"
					>
						See the tiers
						<Icon name="arrow-up-right" size={16} />
					</a>
				</div>

				<dl class="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-ink-700 pt-6">
					<div>
						<dt class="label">Min entry</dt>
						<dd class="num mt-1 text-2xl font-semibold tracking-tight">{money(200)}</dd>
					</div>
					<div>
						<dt class="label">Top daily</dt>
						<dd class="num mt-1 text-2xl font-semibold tracking-tight text-mint-400">{money(4200)}</dd>
					</div>
					<div>
						<dt class="label">First payout</dt>
						<dd class="num mt-1 text-2xl font-semibold tracking-tight">Day 2</dd>
					</div>
				</dl>
			</div>

			<div class="rounded-3xl border border-ink-700 bg-ink-900 p-6 shadow-2xl">
				<div class="flex items-center justify-between">
					<span class="label">Today's production</span>
					<span
						class="inline-flex items-center gap-1.5 rounded-full bg-mint-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-mint-400"
					>
						<Icon name="trend" size={11} stroke={2.2} />
						LIVE
					</span>
				</div>

				<div class="mt-4 grid grid-cols-4 gap-2">
					{#each Array(16) as _, i}
						{@const filled = i < 11}
						<div
							class="grid aspect-square place-items-center rounded-xl border {filled
								? 'border-mint-500/40 bg-mint-500/10'
								: 'border-dashed border-ink-700 bg-ink-800/60'}"
						>
							<Icon
								name={filled ? 'sprout' : 'plus'}
								size={16}
								class={filled ? 'text-mint-400' : 'text-slate-600'}
							/>
						</div>
					{/each}
				</div>

				<div class="mt-5 space-y-2.5">
					<div class="flex items-center justify-between rounded-xl bg-ink-800 px-4 py-3">
						<span class="flex items-center gap-2 text-sm text-slate-400">
							<Icon name="coins" size={15} class="text-slate-500" />
							Daily output
						</span>
						<span class="num font-semibold text-mint-400">{money(data.tiers[1].daily)}</span>
					</div>
					<div class="flex items-center justify-between rounded-xl bg-ink-800 px-4 py-3">
						<span class="flex items-center gap-2 text-sm text-slate-400">
							<Icon name="clock" size={15} class="text-slate-500" />
							Next payout window
						</span>
						<span class="num font-semibold">09:00</span>
					</div>
					<div class="flex items-center justify-between rounded-xl bg-ink-800 px-4 py-3">
						<span class="flex items-center gap-2 text-sm text-slate-400">
							<Icon name="shield" size={15} class="text-slate-500" />
							Status
						</span>
						<span class="font-semibold text-mint-400">Processing normally</span>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section id="ladder" class="border-y border-ink-800 bg-ink-900/50">
		<div class="mx-auto max-w-6xl px-5 py-16">
			<h2 class="text-3xl">The ladder</h2>
			<p class="mt-2 max-w-xl text-slate-400">
				Every tier runs a fixed term and pays a fixed amount per day. Higher tiers pay more per peso.
			</p>

			<div class="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
				{#each data.tiers as tier, i}
					<div
						class="relative flex flex-col rounded-2xl border p-5 {i === 1
							? 'border-mint-500/50 bg-mint-500/[0.06]'
							: 'border-ink-700 bg-ink-900'}"
					>
						{#if i === 1}
							<span
								class="absolute -top-2.5 left-5 rounded-full bg-mint-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-950"
							>
								Most picked
							</span>
						{/if}

						<div class="flex items-center gap-2">
							<span
								class="grid h-8 w-8 place-items-center rounded-lg {i === 1
									? 'bg-mint-500 text-ink-950'
									: 'bg-ink-800 text-mint-400'}"
							>
								<Icon name={tierIcon[tier.id] ?? 'sprout'} size={17} />
							</span>
							<h3 class="text-lg leading-none">{tier.name}</h3>
						</div>

						<p class="mt-2 text-xs text-slate-500">{tier.tagline}</p>

						<p class="num mt-4 text-3xl font-semibold tracking-tight">{money(tier.price)}</p>
						<p class="num mt-1 text-sm font-medium text-mint-400">{money(tier.daily)} / day</p>

						<ul class="mt-4 space-y-1.5 border-t border-ink-700 pt-4 text-sm text-slate-400">
							<li class="flex justify-between">
								<span class="flex items-center gap-1.5"><Icon name="clock" size={13} class="text-slate-600" />Term</span>
								<span class="num text-slate-200">{tier.days} days</span>
							</li>
							<li class="flex justify-between">
								<span class="flex items-center gap-1.5"><Icon name="coins" size={13} class="text-slate-600" />Total output</span>
								<span class="num text-slate-200">{money(tier.daily * tier.days)}</span>
							</li>
							<li class="flex justify-between">
								<span class="flex items-center gap-1.5"><Icon name="trend" size={13} class="text-slate-600" />Multiple</span>
								<span class="num text-slate-200">{tier.multiple}×</span>
							</li>
							<li class="flex justify-between">
								<span class="flex items-center gap-1.5"><Icon name="grid" size={13} class="text-slate-600" />Slots</span>
								<span class="num text-slate-200">{tier.slots}</span>
							</li>
						</ul>

						<a
							href={data.signedIn ? '/farm' : '/register'}
							class="mt-5 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-center text-sm font-bold {i === 1
								? 'bg-mint-500 text-ink-950'
								: 'border border-ink-600 text-slate-200 hover:bg-ink-800'}"
						>
							{i === 0 ? 'Start here' : 'Open a farm'}
							<Icon name="arrow-right" size={15} />
						</a>
					</div>
				{/each}
			</div>

			<p class="mt-6 max-w-3xl text-xs leading-relaxed text-slate-500">
				Sprout is a 30-day trial tier: it earns no referral commission and its
				<span class="num text-slate-400">{money(25)}</span> bonus arrives as upgrade credit. Grower and above
				unlock cash bonuses. Minimum payout <span class="num text-slate-400">{money(data.withdraw.min)}</span>,
				fee <span class="num text-slate-400">{data.withdraw.feeRate * 100}%</span> +
				<span class="num text-slate-400">{money(data.withdraw.feeFlat)}</span>.
			</p>
		</div>
	</section>

	<section class="mx-auto max-w-6xl px-5 py-16">
		<h2 class="text-3xl">How it works</h2>
		<div class="mt-8 grid gap-5 md:grid-cols-3">
			{#each steps as step}
				<div class="rounded-2xl border border-ink-700 bg-ink-900 p-6">
					<div class="flex items-center gap-3">
						<span class="grid h-9 w-9 place-items-center rounded-lg bg-mint-500/10 text-mint-400">
							<Icon name={step.icon} size={18} />
						</span>
						<span class="num text-xs font-semibold text-slate-600">0{step.n}</span>
					</div>
					<h3 class="mt-4 text-lg">{step.title}</h3>
					<p class="mt-1.5 text-sm leading-relaxed text-slate-400">{step.body}</p>
				</div>
			{/each}
		</div>

		<div class="mt-6 rounded-2xl border border-ink-700 bg-ink-900 p-6">
			<div class="flex items-center gap-2">
				<Icon name="hourglass" size={17} class="text-mint-400" />
				<h3 class="text-lg">Payout schedule, in plain terms</h3>
			</div>
			<div class="mt-4 overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead>
						<tr class="border-b border-ink-700">
							<th class="label pb-2 pr-4 font-semibold">Day</th>
							<th class="label pb-2 pr-4 font-semibold">What happens</th>
							<th class="label pb-2 font-semibold">Cashable</th>
						</tr>
					</thead>
					<tbody class="text-slate-300">
						{#each dayRows as row}
							<tr class="border-b border-ink-800 last:border-0">
								<td class="num py-2.5 pr-4 font-medium {row.tone === 'live' ? 'text-mint-400' : ''}">{row.day}</td>
								<td class="py-2.5 pr-4">{row.what}</td>
								<td
									class="num py-2.5 text-xs {row.tone === 'live'
										? 'font-semibold text-mint-400'
										: row.tone === 'muted'
											? 'text-slate-500'
											: 'text-slate-300'}"
								>
									{row.cashable}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</section>

	<footer class="border-t border-ink-800">
		<div class="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
			<div class="flex items-center gap-2">
				<Brand size="sm" />
				<span class="text-ink-600">·</span>
				<p>a demonstration build, not a licensed financial product.</p>
			</div>
			<p class="num">Daily output is fixed per tier; totals shown are over the full term.</p>
		</div>
	</footer>
</div>
