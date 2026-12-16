<script lang="ts">
	import { Dialog } from 'bits-ui';
	import type { PageData, ActionData } from './$types';
	import { money } from '#lib/format';
	import type { TierId } from '#lib/config';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';
	import SlotTimer from '#lib/components/SlotTimer.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let open = $state(false);
	let selected = $state<TierId>('t1');
	let paying = $state(false);
	let bypass = false;

	const tiers = $derived(data.tiers);
	const selectedTier = $derived(tiers.find((t) => t.id === selected) ?? tiers[0]);

	/** Each tier is one growth stage, so the ladder reads as growth. */
	const stage: Record<string, 1 | 2 | 3 | 4> = { t1: 1, t2: 2, t3: 3, t4: 4 };

	function pick(id: TierId) {
		selected = id;
		paying = false;
		bypass = false;
		open = true;
	}

	/** Active farms for one tier, in slot order — each owns its next payout clock. */
	function farmsFor(tierId: TierId) {
		return data.farms.filter((f) => f.tier === tierId);
	}

	$effect(() => {
		if (form?.error) toast('error', form.error);
		else if (form?.bought) toast('success', 'Payment confirmed — farm planted. First payout in 24 hours.');
	});

	function handleSubmit(event: SubmitEvent) {
		if (bypass) return;
		event.preventDefault();
		paying = true;
		// Simulated payment gateway: the real provider redirect slots in here later.
		setTimeout(() => {
			bypass = true;
			paying = false;
			(event.target as HTMLFormElement).requestSubmit();
		}, 1100);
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

	<div class="stagger space-y-3">
		{#each tiers as tier}
			{@const tierFarms = farmsFor(tier.id)}
			<section class="card panel relative overflow-hidden p-4 sm:p-5">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="flex items-start gap-3">
						<span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl {tier.isTrial ? 'bg-tray' : 'bg-lime-200'}">
							<PlotStages stage={stage[tier.id]} size={30} />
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
					<p class="num pt-1 text-xs font-semibold text-ink-500">{tier.used}/{tier.slots} slots used</p>
				</div>

				<!-- Occupancy bar -->
				<div class="mt-3.5 flex h-2 overflow-hidden rounded-full bg-tray">
					<span
						class="grow-bar block rounded-full bg-lime-500"
						style="width: {Math.round((tier.used / tier.slots) * 100)}%"
					></span>
				</div>

				<div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
					{#each Array(tier.slots) as _, i}
						{@const filled = i < tier.used}
						{#if filled}
							{@const farm = tierFarms[i]}
							<div
								class="enter-pop slot-active flex min-h-[8.75rem] flex-col rounded-2xl border border-forest-200 bg-forest-100 p-3"
								style="--d:{i * 40}ms"
							>
								<div class="flex items-start">
									<PlotStages stage={stage[tier.id]} size={44} />
								</div>
								<div class="mt-auto pt-2">
									<p class="text-[11px] leading-tight text-ink-500">
										You'll get
										<span class="num text-sm font-bold text-forest-800">{money(farm?.daily ?? tier.daily)}</span>
									</p>
									<SlotTimer target={farm?.nextPayoutAt ?? null} />
								</div>
							</div>
						{:else}
							<button
								type="button"
								onclick={() => pick(tier.id)}
								aria-label="Purchase a {tier.name} slot for {money(tier.price)}"
								class="pressable group flex min-h-[8.75rem] flex-col items-start justify-between gap-2 rounded-2xl border border-dashed border-line-strong bg-tray p-3 text-left hover:border-forest-400 hover:bg-forest-100"
							>
								<span class="grid h-9 w-9 place-items-center rounded-xl bg-card text-forest-600 ring-1 ring-line transition group-hover:bg-forest-600 group-hover:text-white">
									<Icon name="plus" size={17} stroke={2.2} />
								</span>
								<span class="block w-full">
									<span class="block text-[11px] font-semibold text-ink-500">Purchase slot</span>
									<span class="num block text-base font-bold leading-tight text-ink-800">{money(tier.price)}</span>
									<span class="block pt-0.5 text-[11px] leading-tight text-ink-500">
										Earn <span class="num font-semibold text-forest-600">{money(tier.daily)}</span> per day
									</span>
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
						<PlotStages stage={stage[selected]} size={30} />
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
				<div class="mt-1 flex items-center justify-between border-t border-dashed border-line-strong pt-3">
					<dt class="font-semibold">You receive</dt>
					<dd class="num text-base font-bold">
						{money(selectedTier.daily)}<span class="font-semibold text-ink-400">/day</span>
					</dd>
				</div>
			</dl>

			<!-- Payment method card: sandbox until the provider is wired in. -->
			<div class="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-tray p-3">
				<img
					src="/illustrations/credit-card.svg"
					alt=""
					width="96"
					height="64"
					class="h-12 w-auto shrink-0 object-contain"
				/>
				<div class="min-w-0">
					<p class="text-sm font-semibold text-ink-800">GCash / Card checkout</p>
					<p class="text-xs text-ink-500">Test mode — no real charge. You'll be sent to the payment link here.</p>
				</div>
			</div>

			<form method="POST" action="?/buy" class="mt-4 flex gap-2" onsubmit={handleSubmit}>
				<input type="hidden" name="tier" value={selected} />
				<Dialog.Close
					class="pressable flex-1 rounded-full border border-line-strong px-4 py-3 text-sm font-semibold text-ink-600 hover:bg-tray"
				>
					Cancel
				</Dialog.Close>
				<button
					type="submit"
					disabled={paying}
					data-testid="pay-button"
					class="pressable inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3 text-sm font-bold text-white shadow-[0_12px_24px_-14px_rgba(10,168,142,0.8)] hover:brightness-105 disabled:cursor-wait disabled:opacity-70"
				>
					{#if paying}
						<Icon name="refresh" size={15} class="spin-slow" />
						Processing…
					{:else}
						<Icon name="banknote" size={15} />
						Pay {money(selectedTier.price)}
					{/if}
				</button>
			</form>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
