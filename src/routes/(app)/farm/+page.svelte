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
			<h1 class="flex items-center gap-2.5 text-2xl">
				<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200 text-forest-700">
					<Icon name="grid" size={18} />
				</span>
				Farm grid
			</h1>
			<p class="mt-1.5 text-sm text-ink-500">Sixteen slots. Each farm pays itself every 24 hours.</p>
		</div>
	</div>

	{#if form?.error}
		<div
			class="enter-pop flex items-start gap-2 rounded-2xl border border-coral-300 bg-coral-100 px-4 py-3 text-sm font-medium text-coral-600"
			role="alert"
		>
			<Icon name="alert" size={16} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}
	{#if form?.bought}
		<div
			class="enter-pop flex items-start gap-2 rounded-2xl border border-forest-200 bg-forest-100 px-4 py-3 text-sm font-semibold text-forest-700"
			role="status"
		>
			<Icon name="check" size={16} class="mt-0.5 shrink-0" />
			<span>Farm planted. First payout lands 24 hours from now.</span>
		</div>
	{/if}

	<div class="stagger space-y-3">
		{#each tiers as tier}
			<section class="card panel relative overflow-hidden p-4 sm:p-5">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="flex items-start gap-3">
						<span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl {tier.isTrial ? 'bg-tray' : 'bg-lime-200'}">
							<PlotStages stage={stage[tier.id]} size={28} />
						</span>
						<div>
							<div class="flex items-center gap-2">
								<h2 class="text-lg leading-none">{tier.name}</h2>
								{#if tier.isTrial}
									<span
										class="rounded-full border border-line bg-tray px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-500"
									>
										Starter
									</span>
								{/if}
							</div>
							<p class="num mt-1.5 text-sm text-ink-500">
								{money(tier.price)} <span class="text-ink-300">→</span>
								<span class="font-semibold text-forest-600">{money(tier.daily)}</span>/day · {tier.days} days
							</p>
						</div>
					</div>
					<div class="text-right">
						<p class="num flex items-center justify-end gap-1.5 text-sm font-semibold text-forest-600">
							<Icon name="trend" size={13} />
							{tier.multiple}× total
						</p>
						<p class="num text-xs text-ink-400">{tier.used}/{tier.slots} slots used</p>
					</div>
				</div>

				<!-- Term bar: filled portion is what the tier returns, hatched is the wait. -->
				<div class="mt-3.5 flex h-2 overflow-hidden rounded-full bg-tray">
					<span
						class="grow-bar block rounded-full bg-lime-500"
						style="width: {Math.min(100, Math.round((tier.multiple / 21) * 100))}%"
					></span>
				</div>

				<!-- Three columns on phones so a slot never drops under a 56px tap target. -->
				<div class="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
					{#each Array(tier.slots) as _, i}
						{@const filled = i < tier.used}
						{#if filled}
							<div
								class="enter-pop relative aspect-square overflow-hidden rounded-2xl border border-forest-200 bg-forest-100 p-2.5"
								style="--d:{i * 40}ms"
							>
								<div class="flex h-full flex-col justify-between">
									<PlotStages stage={stage[tier.id]} size={24} />
									<div>
										<span class="num block text-[11px] font-semibold text-forest-700">{money(tier.daily)}</span>
										<span class="text-[9px] font-bold uppercase tracking-wider text-forest-500">live</span>
									</div>
								</div>
							</div>
						{:else}
							<button
								type="button"
								onclick={() => pick(tier.id)}
								aria-label="Plant a {tier.name} farm for {money(tier.price)}"
								class="pressable group relative aspect-square overflow-hidden rounded-2xl border border-dashed border-line-strong bg-tray p-2.5 text-left hover:border-forest-400 hover:bg-forest-100"
							>
								<!-- Bare soil line, so an empty plot reads as ground to plant in. -->
								<span class="pointer-events-none absolute inset-x-2 bottom-2 h-px bg-line-strong"></span>
								<span class="flex h-full flex-col justify-between">
									<span class="grid h-7 w-7 place-items-center rounded-lg bg-card text-forest-600 ring-1 ring-line transition group-hover:bg-forest-600 group-hover:text-white">
										<Icon name="plus" size={14} stroke={2.2} />
									</span>
									<span class="num block text-[11px] font-semibold text-ink-500">{money(tier.price)}</span>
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
		<Dialog.Overlay class="fixed inset-0 z-40 bg-forest-950/55 backdrop-blur-[2px]" />
		<Dialog.Content
			class="enter-pop overscroll-contain fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[28px] border border-line bg-card p-5 shadow-[0_30px_60px_-24px_rgba(4,38,28,0.6)]"
		>
			<div class="flex items-start justify-between gap-3">
				<div class="flex items-center gap-3">
					<span class="grid h-11 w-11 place-items-center rounded-2xl bg-lime-200">
						<PlotStages stage={stage[selected]} size={28} />
					</span>
					<div>
						<Dialog.Title class="text-lg leading-tight">Plant a {selectedTier.name} farm</Dialog.Title>
						<Dialog.Description class="mt-0.5 text-sm text-ink-500">{selectedTier.tagline}</Dialog.Description>
					</div>
				</div>
				<Dialog.Close
					aria-label="Close"
					class="pressable grid h-8 w-8 shrink-0 place-items-center rounded-full bg-tray text-ink-500 hover:text-ink-900"
				>
					<Icon name="x" size={15} />
				</Dialog.Close>
			</div>

			<!-- Receipt, like the reference's payment details sheet. -->
			<dl class="recessed mt-4 space-y-2.5 p-4 text-sm">
				<div class="flex justify-between">
					<dt class="text-ink-500">Daily output</dt>
					<dd class="num font-semibold text-forest-600">{money(selectedTier.daily)}</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-ink-500">First payout</dt>
					<dd class="num font-semibold">in {data.payoutHours}h</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-ink-500">Term</dt>
					<dd class="num font-semibold">{selectedTier.days} days</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-ink-500">Total output</dt>
					<dd class="num font-semibold">{money(selectedTier.total)}</dd>
				</div>
				<div class="mt-1 flex justify-between border-t border-dashed border-line-strong pt-3">
					<dt class="font-semibold">You pay</dt>
					<dd class="num text-base font-bold">{money(selectedTier.price)}</dd>
				</div>
			</dl>

			<p class="num mt-3 flex items-center gap-2 text-xs text-ink-400">
				<span class="inline-flex items-center gap-1.5">
					<span class="grid h-4 w-4 place-items-center rounded-full bg-honey-200 text-honey-600">
						<Icon name="banknote" size={9} stroke={2.2} />
					</span>
					{money(credit)}
				</span>
				<span class="text-ink-200">·</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="grid h-4 w-4 place-items-center rounded-full bg-forest-100 text-forest-600">
						<Icon name="coins" size={9} stroke={2.2} />
					</span>
					{money(earned)}
				</span>
				<span class="text-ink-300">available</span>
			</p>

			{#if !affordable}
				<p class="mt-2.5 flex items-start gap-1.5 rounded-xl border border-honey-300 bg-honey-100 px-3 py-2 text-xs font-medium text-honey-600">
					<Icon name="alert" size={13} class="mt-0.5 shrink-0" />
					<span>You need <span class="num">{money(selectedTier.price - spendable)}</span> more. Top up first.</span>
				</p>
			{/if}

			<form method="POST" action="?/buy" class="mt-4 flex gap-2" onsubmit={() => (open = false)}>
				<input type="hidden" name="tier" value={selected} />
				<Dialog.Close
					class="pressable flex-1 rounded-full border border-line-strong px-4 py-3 text-sm font-semibold text-ink-600 hover:bg-tray"
				>
					Cancel
				</Dialog.Close>
				<button
					type="submit"
					disabled={!affordable}
					class="pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3 text-sm font-bold text-white shadow-[0_12px_24px_-14px_rgba(10,168,142,0.8)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
				>
					<Icon name="sprout" size={15} />
					Confirm
				</button>
			</form>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
