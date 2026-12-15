<script lang="ts">
	import { Dialog } from 'bits-ui';
	import type { PageData, ActionData } from './$types';
	import { money } from '#lib/format';
	import type { TierId } from '#lib/config';
	import Icon from '#lib/components/Icon.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let open = $state(false);
	let selected = $state<TierId>('t1');

	const tiers = $derived(data.tiers);
	const selectedTier = $derived(tiers.find((t) => t.id === selected) ?? tiers[0]);
	const credit = $derived(data.account?.credit ?? 0);
	const earned = $derived(data.account?.earned ?? 0);
	const spendable = $derived(credit + earned);
	const affordable = $derived(spendable >= selectedTier.price);

	/** Each tier is one growth stage, so the ladder reads as growth. */
	const stage: Record<string, 1 | 2 | 3 | 4> = { t1: 1, t2: 2, t3: 3, t4: 4 };

	function pick(id: TierId) {
		selected = id;
		open = true;
	}
</script>

<svelte:head>
	<title>Farm grid — EarnValley</title>
</svelte:head>

<div class="space-y-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="flex items-center gap-2 text-2xl">
				<Icon name="grid" size={19} class="text-mint-400" />
				Farm grid
			</h1>
			<p class="mt-1 text-sm text-moss-400">Sixteen slots. Each farm pays itself every 24 hours.</p>
		</div>
	</div>

	{#if form?.error}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
			role="alert"
		>
			<Icon name="alert" size={15} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}
	{#if form?.bought}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400"
			role="status"
		>
			<Icon name="check" size={15} class="mt-0.5 shrink-0" />
			<span>Farm planted. First payout lands 24 hours from now.</span>
		</div>
	{/if}

	<div class="stagger space-y-3">
		{#each tiers as tier}
			<section class="card lit relative overflow-hidden rounded-[20px] border border-ink-700 bg-ink-900 p-4 sm:p-5">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="flex items-start gap-3">
						<span
							class="grid h-11 w-11 shrink-0 place-items-center rounded-xl {tier.isTrial
								? 'bg-ink-800 text-moss-300'
								: 'bg-mint-500/10 text-mint-400'}"
						>
							<PlotStages stage={stage[tier.id]} size={26} toned="currentColor" />
						</span>
						<div>
							<div class="flex items-center gap-2">
								<h2 class="text-lg leading-none">{tier.name}</h2>
								{#if tier.isTrial}
									<span
										class="rounded-full border border-ink-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-moss-300"
									>
										Starter
									</span>
								{/if}
							</div>
							<p class="num mt-1.5 text-sm text-moss-400">
								{money(tier.price)} <span class="text-moss-600">→</span>
								<span class="text-mint-400">{money(tier.daily)}</span>/day · {tier.days} days
							</p>
						</div>
					</div>
					<div class="text-right">
						<p class="num flex items-center justify-end gap-1.5 text-sm font-semibold text-mint-400">
							<Icon name="trend" size={12} />
							{tier.multiple}× total
						</p>
						<p class="num text-xs text-moss-500">{tier.used}/{tier.slots} slots used</p>
					</div>
				</div>

				<!-- Three columns on phones so a slot never drops under a 56px tap target. -->
				<div class="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
					{#each Array(tier.slots) as _, i}
						{@const filled = i < tier.used}
						{#if filled}
							<div
								class="enter-pop relative aspect-square overflow-hidden rounded-xl border border-mint-500/40 bg-mint-500/[0.08] p-2.5"
								style="--d:{i * 40}ms"
							>
								<div class="flex h-full flex-col justify-between">
									<PlotStages stage={stage[tier.id]} size={22} toned="#4ade9a" />
									<div>
										<span class="num block text-[11px] font-semibold text-mint-400">{money(tier.daily)}</span>
										<span class="text-[9px] uppercase tracking-wider text-mint-500/80">live</span>
									</div>
								</div>
							</div>
						{:else}
							<button
								type="button"
								onclick={() => pick(tier.id)}
								aria-label="Plant a {tier.name} farm for {money(tier.price)}"
								class="pressable group relative aspect-square overflow-hidden rounded-xl border border-dashed border-ink-600 bg-ink-950/40 p-2.5 text-left hover:border-mint-500/60 hover:bg-mint-500/[0.05]"
							>
								<!-- Bare soil, so an empty plot reads as ground to plant in. -->
								<span class="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-ink-700"></span>
								<span class="flex h-full flex-col justify-between">
									<span class="grid h-6 w-6 place-items-center rounded-md bg-ink-800 text-moss-400 transition group-hover:text-mint-400">
										<Icon name="plus" size={13} stroke={2} />
									</span>
									<span class="num block text-[10px] font-medium text-moss-500">{money(tier.price)}</span>
								</span>
							</button>
						{/if}
					{/each}
				</div>
			</section>
		{/each}
	</div>
</div>

<Dialog.Root bind:open>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" />
		<Dialog.Content
			class="enter-pop fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-[20px] border border-ink-600 bg-ink-900 p-5 shadow-2xl"
		>
			<Dialog.Title class="flex items-center gap-2 text-lg">
				<PlotStages stage={stage[selected]} size={20} toned="#4ade9a" />
				Plant a {selectedTier.name} farm
			</Dialog.Title>
			<Dialog.Description class="mt-1 text-sm text-moss-400">{selectedTier.tagline}</Dialog.Description>

			<dl class="recessed mt-4 space-y-2 p-4 text-sm">
				<div class="flex justify-between">
					<dt class="text-moss-400">Daily output</dt>
					<dd class="num font-semibold text-mint-400">{money(selectedTier.daily)}</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-moss-400">First payout</dt>
					<dd class="num font-semibold">in {data.payoutHours}h</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-moss-400">Term</dt>
					<dd class="num font-semibold">{selectedTier.days} days</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-moss-400">Total output</dt>
					<dd class="num font-semibold">{money(selectedTier.total)}</dd>
				</div>
				<div class="flex justify-between border-t border-ink-700 pt-2">
					<dt class="font-medium">You pay</dt>
					<dd class="num font-semibold">{money(selectedTier.price)}</dd>
				</div>
			</dl>

			<p class="num mt-3 flex items-center gap-2 text-xs text-moss-500">
				<span class="inline-flex items-center gap-1"><Icon name="banknote" size={11} class="text-gold-400/80" /> {money(credit)}</span>
				<span class="text-moss-600">·</span>
				<span class="inline-flex items-center gap-1"><Icon name="coins" size={11} class="text-mint-400/80" /> {money(earned)}</span>
			</p>

			{#if !affordable}
				<p class="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-450/40 bg-amber-450/10 px-3 py-2 text-xs text-amber-450">
					<Icon name="alert" size={13} class="mt-0.5 shrink-0" />
					<span>You need <span class="num">{money(selectedTier.price - spendable)}</span> more. Top up first.</span>
				</p>
			{/if}

			<form method="POST" action="?/buy" class="mt-4 flex gap-2" onsubmit={() => (open = false)}>
				<input type="hidden" name="tier" value={selected} />
				<Dialog.Close
					class="pressable flex-1 rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-moss-300 hover:bg-ink-800"
				>
					Cancel
				</Dialog.Close>
				<button
					type="submit"
					disabled={!affordable}
					class="pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-sm font-bold text-ink-950 hover:bg-mint-400 disabled:cursor-not-allowed disabled:opacity-40"
				>
					<Icon name="sprout" size={15} />
					Confirm
				</button>
			</form>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
