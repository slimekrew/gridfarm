<script lang="ts">
	import type { PageData } from './$types';
	import { money } from '$lib/format';

	let { data }: { data: PageData } = $props();

	const featured = $derived(data.tiers.filter((t) => t.id !== 't1'));

	const steps = [
		{ n: 1, title: 'Top up', body: 'Fund your wallet from ₱200. GCash, Maya, or bank transfer.' },
		{ n: 2, title: 'Plant a farm', body: 'Pick a tier. Each farm pays a fixed amount every single day.' },
		{ n: 3, title: 'Cash out', body: 'Payouts clear from day two. Every other day after that.' }
	];
</script>

<svelte:head>
	<title>GridFarm — plant a farm, cash out every other day</title>
</svelte:head>

<div class="min-h-dvh">
	<header class="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
		<div class="flex items-center gap-2.5">
			<div class="grid h-9 w-9 place-items-center rounded-xl bg-mint-500 text-ink-950 font-black">G</div>
			<span class="text-lg font-bold tracking-tight">GridFarm</span>
		</div>
		<nav class="flex items-center gap-2 text-sm">
			{#if data.signedIn}
				<a href="/dashboard" class="rounded-lg bg-mint-500 px-4 py-2 font-semibold text-ink-950">Open app</a>
			{:else}
				<a href="/login" class="rounded-lg px-3 py-2 text-slate-300 hover:text-white">Log in</a>
				<a href="/register" class="rounded-lg bg-mint-500 px-4 py-2 font-semibold text-ink-950">Get started</a>
			{/if}
		</nav>
	</header>

	<section class="mx-auto max-w-6xl px-5 pt-10 pb-16">
		<div class="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-center">
			<div>
				<div class="inline-flex items-center gap-2 rounded-full border border-mint-500/30 bg-mint-500/10 px-3 py-1 text-xs font-semibold text-mint-400">
					<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400"></span>
					Payout windows open 9AM and 9PM
				</div>
				<h1 class="mt-5 text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
					Plant a farm.<br />
					<span class="text-mint-400">Get paid every day.</span>
				</h1>
				<p class="mt-5 max-w-xl text-lg text-slate-400">
					Four tiers, fixed daily output, sixty days of production. Start at
					{money(200)} and cash out from day two — no lockup, no waiting for a cycle to mature.
				</p>

				<div class="mt-7 flex flex-wrap items-center gap-3">
					<a href="/register" class="rounded-xl bg-mint-500 px-6 py-3 text-base font-bold text-ink-950 hover:bg-mint-400">
						Create account — {money(100)} bonus
					</a>
					<a href="#ladder" class="rounded-xl border border-ink-600 px-6 py-3 text-base font-semibold text-slate-200 hover:border-ink-600/80 hover:bg-ink-800">
						See the tiers
					</a>
				</div>

				<dl class="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-ink-700 pt-6">
					<div>
						<dt class="text-xs uppercase tracking-wider text-slate-500">Min entry</dt>
						<dd class="mt-1 text-2xl font-bold">{money(200)}</dd>
					</div>
					<div>
						<dt class="text-xs uppercase tracking-wider text-slate-500">Top daily</dt>
						<dd class="mt-1 text-2xl font-bold text-mint-400">{money(4200)}</dd>
					</div>
					<div>
						<dt class="text-xs uppercase tracking-wider text-slate-500">First payout</dt>
						<dd class="mt-1 text-2xl font-bold">Day 2</dd>
					</div>
				</dl>
			</div>

			<div class="rounded-3xl border border-ink-700 bg-ink-900 p-6 shadow-2xl">
				<div class="flex items-center justify-between text-xs text-slate-500">
					<span>Today's production</span>
					<span class="rounded-full bg-mint-500/10 px-2 py-0.5 font-semibold text-mint-400">live</span>
				</div>
				<div class="mt-4 grid grid-cols-4 gap-2">
					{#each Array(16) as _, i}
						{@const filled = i < 11}
						<div
							class="aspect-square rounded-xl border {filled
								? 'border-mint-500/40 bg-mint-500/10'
								: 'border-ink-700 bg-ink-800/60 border-dashed'}"
						>
							<div class="grid h-full place-items-center text-[10px] font-semibold {filled ? 'text-mint-400' : 'text-slate-600'}">
								{filled ? '●' : '+'}
							</div>
						</div>
					{/each}
				</div>
				<div class="mt-5 space-y-2.5">
					<div class="flex items-center justify-between rounded-xl bg-ink-800 px-4 py-3">
						<span class="text-sm text-slate-400">Daily output</span>
						<span class="font-bold text-mint-400">{money(data.tiers[1].daily)}</span>
					</div>
					<div class="flex items-center justify-between rounded-xl bg-ink-800 px-4 py-3">
						<span class="text-sm text-slate-400">Next payout window</span>
						<span class="font-semibold">09:00</span>
					</div>
					<div class="flex items-center justify-between rounded-xl bg-ink-800 px-4 py-3">
						<span class="text-sm text-slate-400">Status</span>
						<span class="font-semibold text-mint-400">Processing normally</span>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section id="ladder" class="border-y border-ink-800 bg-ink-900/50">
		<div class="mx-auto max-w-6xl px-5 py-16">
			<h2 class="text-2xl font-bold tracking-tight">The ladder</h2>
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
							<span class="absolute -top-2.5 left-5 rounded-full bg-mint-500 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-ink-950">
								Most picked
							</span>
						{/if}
						<div class="flex items-baseline justify-between">
							<h3 class="font-bold">{tier.name}</h3>
							<span class="text-xs text-slate-500">{tier.slots} slots</span>
						</div>
						<p class="text-xs text-slate-500">{tier.tagline}</p>
						<p class="mt-4 text-3xl font-black">{money(tier.price)}</p>
						<p class="mt-1 text-sm font-semibold text-mint-400">{money(tier.daily)} / day</p>
						<ul class="mt-4 space-y-1.5 border-t border-ink-700 pt-4 text-sm text-slate-400">
							<li class="flex justify-between"><span>Term</span><span class="text-slate-200">{tier.days} days</span></li>
							<li class="flex justify-between"><span>Total output</span><span class="text-slate-200">{money(tier.daily * tier.days)}</span></li>
							<li class="flex justify-between"><span>Multiple</span><span class="text-slate-200">{tier.multiple}×</span></li>
							<li class="flex justify-between"><span>Deposit back</span><span class="text-slate-200">day {tier.breakEven}</span></li>
						</ul>
						<a
							href={data.signedIn ? '/farm' : '/register'}
							class="mt-5 rounded-xl px-4 py-2.5 text-center text-sm font-bold {i === 1
								? 'bg-mint-500 text-ink-950'
								: 'border border-ink-600 text-slate-200 hover:bg-ink-800'}"
						>
							{i === 0 ? 'Start here' : 'Open a farm'}
						</a>
					</div>
				{/each}
			</div>

			<p class="mt-6 text-xs text-slate-500">
				Sprout is a 30-day trial tier: it earns no referral commission and its {money(25)} bonus arrives as
				upgrade credit. Grower and above unlock cash bonuses. Minimum payout {money(data.withdraw.min)},
				fee {data.withdraw.feeRate * 100}% + {money(data.withdraw.feeFlat)}.
			</p>
		</div>
	</section>

	<section class="mx-auto max-w-6xl px-5 py-16">
		<h2 class="text-2xl font-bold tracking-tight">How it works</h2>
		<div class="mt-8 grid gap-5 md:grid-cols-3">
			{#each steps as step}
				<div class="rounded-2xl border border-ink-700 bg-ink-900 p-6">
					<div class="grid h-9 w-9 place-items-center rounded-lg bg-mint-500/10 font-bold text-mint-400">
						{step.n}
					</div>
					<h3 class="mt-4 font-semibold">{step.title}</h3>
					<p class="mt-1.5 text-sm text-slate-400">{step.body}</p>
				</div>
			{/each}
		</div>

		<div class="mt-6 rounded-2xl border border-ink-700 bg-ink-900 p-6">
			<h3 class="font-semibold">Payout schedule, in plain terms</h3>
			<div class="mt-4 overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="text-xs uppercase tracking-wider text-slate-500">
						<tr>
							<th class="pb-2 pr-4 font-medium">Day</th>
							<th class="pb-2 pr-4 font-medium">What happens</th>
							<th class="pb-2 font-medium">Cashable</th>
						</tr>
					</thead>
					<tbody class="text-slate-300">
						<tr class="border-t border-ink-700">
							<td class="py-2.5 pr-4 font-semibold">Day 0</td>
							<td class="py-2.5 pr-4">Register, top up, plant a farm</td>
							<td class="py-2.5 text-slate-500">no</td>
						</tr>
						<tr class="border-t border-ink-700">
							<td class="py-2.5 pr-4 font-semibold">Day 1</td>
							<td class="py-2.5 pr-4">First day of production accrues</td>
							<td class="py-2.5 text-slate-500">no — settles overnight</td>
						</tr>
						<tr class="border-t border-ink-700">
							<td class="py-2.5 pr-4 font-semibold text-mint-400">Day 2</td>
							<td class="py-2.5 pr-4">Settlement lands, payout window opens</td>
							<td class="py-2.5 font-semibold text-mint-400">yes</td>
						</tr>
						<tr class="border-t border-ink-700">
							<td class="py-2.5 pr-4 font-semibold">Every 2 days</td>
							<td class="py-2.5 pr-4">Next payout, one order in flight at a time</td>
							<td class="py-2.5 text-slate-300">yes</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>
	</section>

	<footer class="border-t border-ink-800">
		<div class="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
			<p>GridFarm — a demonstration build. Not a licensed financial product.</p>
			<p>Daily output is fixed per tier; totals shown are over the full term.</p>
		</div>
	</footer>
</div>
