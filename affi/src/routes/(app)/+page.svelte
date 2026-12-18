<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDate } from '#lib/format';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import EmptyArt from '#lib/components/EmptyArt.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';

	let { data }: { data: PageData } = $props();

	let copied = $state(false);
	const stage: Record<string, 1 | 2 | 3 | 4> = { t1: 1, t2: 2, t3: 3, t4: 4 };

	const link = $derived(`${data.origin}/register?ref=${data.code}`);
	const message = $derived(
		`Grow a farm with me on EarnValley — ₱50 free when you sign up: ${link}`
	);

	async function copy() {
		try {
			await navigator.clipboard.writeText(link);
			copied = true;
			toast('success', 'Affiliate link copied to clipboard.');
			setTimeout(() => (copied = false), 1800);
		} catch {
			copied = false;
		}
	}
</script>

<svelte:head>
	<title>Promote — EarnValley Affiliates</title>
</svelte:head>

<div class="space-y-4">
	<section class="enter hero-card relative overflow-hidden rounded-[22px] p-5 sm:p-6">
		<div class="relative flex flex-wrap items-start justify-between gap-3">
			<div>
				<p class="text-[10px] font-bold uppercase tracking-[0.12em] text-lime-400">Affiliate dashboard</p>
				<h1 class="mt-1 flex items-center gap-2.5 text-2xl text-white">
					<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-400 text-forest-900">
						<Icon name="share" size={18} />
					</span>
					Promote &amp; earn
				</h1>
				<p class="mt-1.5 max-w-lg text-sm text-white/70">
					Share your link. When someone signs up and buys a farm, you earn
					<span class="font-semibold text-lime-400">{data.percent}</span> of their tier price.
				</p>
			</div>
			<div class="rounded-xl border border-white/10 bg-forest-950/50 px-3.5 py-2.5">
				<p class="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/55">Available to withdraw</p>
				<p class="num mt-0.5 text-xl font-semibold text-lime-400">{money(data.account.earned)}</p>
			</div>
		</div>

		<div class="relative mt-5 rounded-xl border border-white/10 bg-forest-950/50 p-3.5">
			<p class="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/55">Your affiliate link</p>
			<div class="mt-1.5 flex items-center justify-between gap-2">
				<p class="num truncate text-sm font-semibold tracking-wide text-lime-400">{data.code}</p>
				<button
					type="button"
					onclick={copy}
					class="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lime-400 px-3.5 py-2 text-xs font-bold text-forest-900 hover:bg-lime-300"
				>
					<Icon name={copied ? 'check' : 'copy'} size={12} stroke={2.2} />
					{copied ? 'Copied' : 'Copy link'}
				</button>
			</div>
			<p class="num mt-2 truncate rounded-lg bg-forest-950/60 px-2.5 py-1.5 text-[11px] text-white/55">{link}</p>
			<div class="mt-3 flex flex-wrap gap-2">
				<a
					href={link}
					target="_blank"
					rel="noopener noreferrer"
					class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
				>
					<Icon name="arrow-up-right" size={13} /> Open link
				</a>
				<a
					href="https://www.facebook.com/sharer/sharer.php?u={encodeURIComponent(link)}"
					target="_blank"
					rel="noopener noreferrer"
					class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
				>
					<Icon name="users" size={13} /> Share on Facebook
				</a>
				<a
					href="sms:?&body={encodeURIComponent(message)}"
					class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
				>
					<Icon name="phone" size={13} /> SMS
				</a>
			</div>
		</div>
	</section>

	<div class="stagger grid grid-cols-2 gap-2.5 sm:grid-cols-4">
		<div class="panel p-3.5">
			<p class="label text-[10px]">Sales</p>
			<p class="num mt-1 text-xl font-semibold sm:text-2xl">{data.summary.count}</p>
		</div>
		<div class="panel p-3.5">
			<p class="label text-[10px]">Sales volume</p>
			<p class="num mt-1 text-xl font-semibold sm:text-2xl">{money(data.summary.volume)}</p>
		</div>
		<div class="rounded-[14px] border border-lime-500/50 bg-lime-200 p-3.5">
			<p class="label text-[10px] text-forest-700">Total commission</p>
			<p class="num mt-1 text-xl font-bold text-forest-700 sm:text-2xl">{money(data.summary.commission)}</p>
		</div>
		<div class="rounded-[14px] border border-honey-300 bg-honey-100 p-3.5">
			<p class="label text-[10px] text-honey-600">In review</p>
			<p class="num mt-1 text-xl font-semibold text-honey-600 sm:text-2xl">{money(data.account.held)}</p>
		</div>
	</div>

	<section class="enter panel p-5">
		<h2 class="flex items-center gap-2 text-base">
			<span class="grid h-7 w-7 place-items-center rounded-lg bg-forest-100 text-forest-600">
				<Icon name="zap" size={15} />
			</span>
			How to promote
		</h2>
		<ol class="mt-4 space-y-3 text-sm text-ink-600">
			<li class="flex gap-3">
				<span class="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-forest-700 text-[11px] font-bold text-white">1</span>
				<span><strong class="text-ink-800">Share your link.</strong> Post it on Facebook, TikTok, Messenger groups, or send it to friends. Every signup through your link is tagged to you automatically.</span>
			</li>
			<li class="flex gap-3">
				<span class="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-forest-700 text-[11px] font-bold text-white">2</span>
				<span><strong class="text-ink-800">They sign up and buy a farm tier.</strong> The signup is free and comes with ₱50 welcome bonus. A commission counts when they buy any farm.</span>
			</li>
			<li class="flex gap-3">
				<span class="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-forest-700 text-[11px] font-bold text-white">3</span>
				<span><strong class="text-ink-800">Earn {data.percent} per sale.</strong> Tier 1 pays ₱20, Tier 2 pays ₱80, Tier 3 pays ₱300, Tier 4 pays ₱1,200. Commissions stack with every sale.</span>
			</li>
			<li class="flex gap-3">
				<span class="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-forest-700 text-[11px] font-bold text-white">4</span>
				<span><strong class="text-ink-800">Withdraw at ₱100.</strong> Add a GCash, Maya, or GoTyme account on the Withdraw page, request a payout, and wait for admin approval.</span>
			</li>
		</ol>
	</section>

	<section class="enter panel p-5">
		<h2 class="flex items-center gap-2 text-base">
			<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-forest-600">
				<Icon name="percent" size={15} />
			</span>
			What are the tiers?
		</h2>
		<p class="mt-2 text-sm leading-relaxed text-ink-500">
			EarnValley farms come in four paid tiers. The tier price is what your invited user pays once; it sets
			the daily farm payout and the term length. Your affiliate commission is {data.percent} of that one-time tier price.
		</p>
		<ul class="mt-4 divide-y divide-line">
			{#each data.ladder as tier (tier.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
					<span class="flex min-w-0 items-center gap-2.5">
						<span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-tray">
							<PlotStages stage={stage[tier.id]} size={22} />
						</span>
						<span class="min-w-0">
							<span class="block text-sm font-semibold text-ink-800">{tier.name}</span>
							<span class="text-xs text-ink-400">{tier.tagline}</span>
							<span class="num mt-0.5 block text-xs text-ink-500">
								{money(tier.price)} one-time · earns {money(tier.daily)}/day for {tier.days} days
							</span>
						</span>
					</span>
					<span class="shrink-0 rounded-full bg-forest-100 px-3 py-1.5 text-right">
						<span class="block text-[10px] font-semibold uppercase tracking-wider text-forest-600">You earn</span>
						<span class="num text-sm font-bold text-forest-700">+{money(tier.commission)}</span>
					</span>
				</li>
			{/each}
		</ul>
		<p class="mt-4 rounded-xl border border-dashed border-line-strong bg-tray/70 px-4 py-3 text-xs leading-relaxed text-ink-500">
			Example: a friend buys Tier 2 Grower for {money(800)}. Your commission is {money(80)}. Five Tier 2
			sales = {money(400)}. There is no cap on how many sales you can make.
		</p>
	</section>

	<section class="enter panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-line px-4 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="inbox" size={15} />
				</span>
				Recent sales
			</h2>
			<a href="/sales" class="text-xs font-semibold text-forest-700 hover:text-forest-600">View all</a>
		</div>
		{#if data.sales.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="friends" size={48} class="shrink-0" />
				<p class="text-sm text-ink-500">No sales yet. Share your link to get the first one.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-line">
				{#each data.sales as sale (sale.id)}
					<li class="flex items-center justify-between gap-3 px-4 py-3.5">
						<div class="min-w-0">
							<p class="truncate text-sm font-medium text-ink-800">{sale.buyer} · {sale.tierName}</p>
							<p class="num text-xs text-ink-400">{shortDate(sale.createdAt)} · tier price {money(sale.price)}</p>
						</div>
						<p class="num shrink-0 text-sm font-semibold text-forest-600">+{money(sale.amount)}</p>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
