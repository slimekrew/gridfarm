<script lang="ts">
	import { Dialog } from 'bits-ui';
	import type { PageData, ActionData } from './$types';
	import { money } from '#lib/format';
	import type { TierId } from '#lib/config';
	import Icon from '#lib/components/Icon.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let open = $state(false);
	let selected = $state<TierId>('t1');

	const tiers = $derived(data.tiers);
	const selectedTier = $derived(tiers.find((t) => t.id === selected) ?? tiers[0]);
	const credit = $derived(data.account?.credit ?? 0);
	const earned = $derived(data.account?.earned ?? 0);
	const spendable = $derived(credit + earned);
	const affordable = $derived(spendable >= selectedTier.price);

	const tierIcon: Record<string, 'sprout' | 'leaf' | 'layers' | 'sparkles'> = {
		t1: 'sprout',
		t2: 'leaf',
		t3: 'layers',
		t4: 'sparkles'
	};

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
			<p class="mt-1 text-sm text-slate-400">Sixteen slots. Each farm pays itself every 24 hours.</p>
		</div>
		<div class="flex gap-2">
			<a
				href="/wallet"
				class="pressable inline-flex items-center gap-2 rounded-xl border border-ink-700 px-3.5 py-2.5 text-sm font-semibold text-slate-200 hover:border-ink-600 hover:bg-ink-900"
			>
				<Icon name="banknote" size={15} class="text-slate-500" />
				Credit <span class="num text-mint-400">{money(credit)}</span>
			</a>
		</div>
	</div>

	{#if form?.error}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
		>
			<Icon name="alert" size={15} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}
	{#if form?.bought}
		<div
			class="enter-pop flex items-start gap-2 rounded-xl border border-mint-500/40 bg-mint-500/10 px-4 py-3 text-sm text-mint-400"
		>
			<Icon name="check" size={15} class="mt-0.5 shrink-0" />
			<span>Farm planted. First payout lands 24 hours from now.</span>
		</div>
	{/if}

	<div class="stagger space-y-3">
		{#each tiers as tier}
			<section class="card rounded-2xl border border-ink-700 bg-ink-900 p-4 sm:p-5">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="flex items-start gap-3">
						<span
							class="grid h-9 w-9 shrink-0 place-items-center rounded-lg {tier.isTrial
								? 'bg-ink-800 text-slate-400'
								: 'bg-mint-500/10 text-mint-400'}"
						>
							<Icon name={tierIcon[tier.id] ?? 'sprout'} size={18} />
						</span>
						<div>
							<div class="flex items-center gap-2">
								<h2 class="text-lg leading-none">{tier.name}</h2>
								{#if tier.isTrial}
									<span
										class="rounded-full bg-ink-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400"
									>
										Starter
									</span>
								{/if}
							</div>
							<p class="num mt-1.5 text-sm text-slate-400">
								{money(tier.price)} <span class="text-slate-600">→</span>
								<span class="text-mint-400">{money(tier.daily)}</span>/day · {tier.days} days
							</p>
						</div>
					</div>
					<div class="text-right">
						<p class="num flex items-center justify-end gap-1.5 text-sm font-semibold text-mint-400">
							<Icon name="trend" size={12} />
							{tier.multiple}× total
						</p>
						<p class="num text-xs text-slate-500">{tier.used}/{tier.slots} slots used</p>
					</div>
				</div>

				<div class="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-6">
					{#each Array(tier.slots) as _, i}
						{@const filled = i < tier.used}
						{#if filled}
							<div class="enter-pop aspect-square rounded-xl border border-mint-500/40 bg-mint-500/10 p-2" style="--d:{i * 40}ms">
								<div class="flex h-full flex-col justify-between">
									<Icon name="sprout" size={14} class="text-mint-400" />
									<div>
										<span class="num block text-[10px] font-semibold text-mint-400">{money(tier.daily)}</span>
										<span class="text-[9px] uppercase tracking-wider text-mint-500/70">live</span>
									</div>
								</div>
							</div>
						{:else}
							<button
								type="button"
								onclick={() => pick(tier.id)}
								class="pressable aspect-square rounded-xl border border-dashed border-ink-600 bg-ink-800/40 p-2 hover:border-mint-500/60 hover:bg-mint-500/[0.06]"
							>
								<div class="flex h-full flex-col justify-between text-left">
									<Icon name="plus" size={14} class="text-slate-600" />
									<span class="num block text-[9px] text-slate-500">{money(tier.price)}</span>
								</div>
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
			class="enter-pop fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-ink-600 bg-ink-900 p-5 shadow-2xl"
		>
			<Dialog.Title class="flex items-center gap-2 text-lg">
				<Icon name={tierIcon[selected]} size={18} class="text-mint-400" />
				Plant a {selectedTier.name} farm
			</Dialog.Title>
			<Dialog.Description class="mt-1 text-sm text-slate-400">{selectedTier.tagline}</Dialog.Description>

			<dl class="mt-4 space-y-2 rounded-xl bg-ink-800 p-4 text-sm">
				<div class="flex justify-between">
					<dt class="text-slate-400">Daily output</dt>
					<dd class="num font-semibold text-mint-400">{money(selectedTier.daily)}</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-slate-400">First payout</dt>
					<dd class="num font-semibold">in {data.payoutHours}h</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-slate-400">Term</dt>
					<dd class="num font-semibold">{selectedTier.days} days</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-slate-400">Total output</dt>
					<dd class="num font-semibold">{money(selectedTier.total)}</dd>
				</div>
				<div class="flex justify-between border-t border-ink-700 pt-2">
					<dt class="font-medium">You pay</dt>
					<dd class="num font-semibold">{money(selectedTier.price)}</dd>
				</div>
			</dl>

			<p class="num mt-3 text-xs text-slate-500">
				Credit {money(credit)} · earned {money(earned)}
			</p>

			{#if !affordable}
				<p
					class="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-450/40 bg-amber-450/10 px-3 py-2 text-xs text-amber-450"
				>
					<Icon name="alert" size={13} class="mt-0.5 shrink-0" />
					<span>You need <span class="num">{money(selectedTier.price - spendable)}</span> more. Top up first.</span>
				</p>
			{/if}

			<form method="POST" action="?/buy" class="mt-4 flex gap-2" onsubmit={() => (open = false)}>
				<input type="hidden" name="tier" value={selected} />
				<Dialog.Close
					class="pressable flex-1 rounded-xl border border-ink-600 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-ink-800"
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
