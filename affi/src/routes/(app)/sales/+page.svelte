<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDateTime } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import EmptyArt from '#lib/components/EmptyArt.svelte';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>My sales — EarnValley Affiliates</title>
</svelte:head>

<div class="space-y-4">
	<div>
		<h1 class="flex items-center gap-2.5 text-2xl">
			<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200 text-forest-700">
				<Icon name="chart" size={18} />
			</span>
			My sales
		</h1>
		<p class="mt-1.5 text-sm text-ink-500">Every farm bought through your affiliate link, newest first.</p>
	</div>

	<div class="stagger grid grid-cols-3 gap-2.5">
		<div class="panel p-3.5">
			<p class="label text-[10px]">Sales</p>
			<p class="num mt-1 text-xl font-semibold sm:text-2xl">{data.summary.count}</p>
		</div>
		<div class="panel p-3.5">
			<p class="label text-[10px]">Volume</p>
			<p class="num mt-1 text-xl font-semibold sm:text-2xl">{money(data.summary.volume)}</p>
		</div>
		<div class="rounded-[14px] border border-lime-500/50 bg-lime-200 p-3.5">
			<p class="label text-[10px] text-forest-700">Commission</p>
			<p class="num mt-1 text-xl font-bold text-forest-700 sm:text-2xl">{money(data.summary.commission)}</p>
		</div>
	</div>

	<section class="enter panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-line px-4 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="inbox" size={15} />
				</span>
				Sale history
			</h2>
			<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">{data.sales.length}</span>
		</div>
		{#if data.sales.length === 0}
			<div class="flex items-center gap-3 px-4 py-5">
				<EmptyArt scene="friends" size={52} class="shrink-0" />
				<p class="text-sm text-ink-500">No sales yet. Share your affiliate link to get started.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-line">
				{#each data.sales as sale (sale.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
						<div class="min-w-0">
							<p class="truncate text-sm font-semibold text-ink-800">{sale.buyer} · {sale.tierName}</p>
							<p class="num text-xs text-ink-400">
								{shortDateTime(sale.createdAt)} · tier price {money(sale.price)}
							</p>
						</div>
						<div class="shrink-0 text-right">
							<p class="num text-sm font-bold text-forest-600">+{money(sale.amount)}</p>
							<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">commission</p>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
