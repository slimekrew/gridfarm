<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { invalidateAll } from '$app/navigation';
	import { enhance, deserialize } from '$app/forms';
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

	const tiers = $derived(data.tiers);
	const selectedTier = $derived(tiers.find((t) => t.id === selected) ?? tiers[0]);

	/** Each tier is one growth stage, so the ladder reads as growth. */
	const stage: Record<string, 1 | 2 | 3 | 4> = { t1: 1, t2: 2, t3: 3, t4: 4 };

	function pick(id: TierId) {
		selected = id;
		paying = false;
		open = true;
	}

	/** Active farms for one tier, in slot order — each owns its next payout clock. */
	function farmsFor(tierId: TierId) {
		return data.farms.filter((f) => f.tier === tierId);
	}

	$effect(() => {
		if (form?.error) toast('error', form.error);
		else if (form && 'checked' in form && form.checked) {
			if (form.boughtTiers && form.boughtTiers.length > 0) {
				toast('success', 'Payment confirmed — farm planted. First payout in 24 hours.');
			} else {
				toast('info', 'No confirmed payment yet. If you just paid, wait a moment and check again.');
			}
		}
	});

	/** Bounded auto-retry while a pending payment is on screen (server throttles gateway calls). */
	let pollDeadline = 0;
	$effect(() => {
		const hasPending = data.pendingOrders.length > 0;
		if (!hasPending) {
			pollDeadline = 0;
			return;
		}
		const now = Date.now();
		if (pollDeadline === 0 || now > pollDeadline) pollDeadline = now + 90_000;
		const timer = setInterval(() => {
			if (Date.now() <= pollDeadline) void invalidateAll();
		}, 5000);
		return () => clearInterval(timer);
	});

	/** Returning from the gateway tab (back button, tab switch) refreshes status. */
	$effect(() => {
		const refresh = () => {
			if (document.visibilityState === 'visible') void invalidateAll();
		};
		window.addEventListener('focus', refresh);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			window.removeEventListener('focus', refresh);
			document.removeEventListener('visibilitychange', refresh);
		};
	});

	/**
	 * Submits the checkout action as a SvelteKit JSON action and follows a
	 * redirect result with a hard navigation. A native submit through the
	 * dialog portal can stall without following the cross-origin payment URL;
	 * this also re-enables the button when the action returns an error.
	 */
	type BuyResult =
		| { type: 'redirect'; location: string }
		| { type: 'failure'; data?: { error?: string } }
		| { type: 'error'; error?: { message?: string } }
		| { type: 'success' };

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (paying) return;
		const form = event.currentTarget as HTMLFormElement;
		const formData = new FormData(form, event.submitter as HTMLElement | null);
		const body = new URLSearchParams();
		for (const [key, value] of formData.entries()) {
			if (typeof value === 'string') body.set(key, value);
		}

		paying = true;
		try {
			const response = await fetch('?/buy', {
				method: 'POST',
				headers: {
					accept: 'application/json',
					'x-sveltekit-action': 'true'
				},
				body,
				cache: 'no-store'
			});
			let result: BuyResult | null = null;
			try {
				result = deserialize(await response.text()) as unknown as BuyResult;
			} catch {
				result = null;
			}

			if (result?.type === 'redirect' && typeof result.location === 'string') {
				window.location.assign(result.location);
				return;
			}
			paying = false;
			if (result?.type === 'failure') {
				toast('error', result.data?.error ?? 'Could not start the checkout. Try again.');
				await invalidateAll();
			} else if (result?.type === 'error') {
				toast('error', result.error?.message ?? 'Could not start the checkout. Try again.');
			} else {
				await invalidateAll();
			}
		} catch {
			paying = false;
			toast('error', 'Could not start the checkout. Check your connection and try again.');
		}
	}

	$effect(() => {
		if (!open) paying = false;
	});

	/** Returning from GKAS via the back button can restore the page from bfcache
	 *  with `paying` still true from the first click; reset it so Pay works again. */
	$effect(() => {
		const onPageShow = () => {
			paying = false;
		};
		window.addEventListener('pageshow', onPageShow);
		return () => window.removeEventListener('pageshow', onPageShow);
	});

	const pendingTier = (id: string | null) => data.tiers.find((t) => t.id === id) ?? null;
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

	{#if data.pendingOrders.length > 0}
		<section class="panel p-4 sm:p-5">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="flex items-center gap-2 text-base font-semibold">
					<span class="grid h-7 w-7 place-items-center rounded-lg bg-honey-100 text-honey-600">
						<Icon name="clock" size={15} />
					</span>
					Pending GCash payments
				</h2>
				<form method="POST" action="?/check" use:enhance>
					<button
						type="submit"
						class="pressable inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-3.5 py-1.5 text-xs font-semibold text-ink-600 hover:border-forest-400 hover:text-forest-700"
					>
						<Icon name="refresh" size={13} />
						I've paid — check payment
					</button>
				</form>
			</div>
			<ul class="mt-3 divide-y divide-line">
				{#each data.pendingOrders as order}
					{@const tier = pendingTier(order.tier)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
						<div>
							<p class="font-semibold text-ink-800">
								{tier?.name ?? 'Farm'} slot · <span class="num">{money(order.amount)}</span>
								<span class="ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider {order.status === 'EXPIRED'
									? 'bg-coral-100 text-coral-600'
									: 'bg-honey-100 text-honey-600'}">
									{order.status === 'EXPIRED' ? 'expired' : 'awaiting payment'}
								</span>
							</p>
							<p class="num text-xs text-ink-400">
								Order {order.providerOrderNo ?? order.id} · {order.status === 'EXPIRED' ? 'expired' : 'expires'} {new Date(order.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
							</p>
						</div>
						{#if order.status === 'PENDING' && order.paymentUrl}
							<a
								href={order.paymentUrl}
								class="pressable inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-105"
							>
								<Icon name="arrow-up-right" size={12} />
								Complete payment
							</a>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<div class="stagger space-y-3">
		{#each tiers as tier}
			{@const tierFarms = farmsFor(tier.id)}
			<section class="card panel relative overflow-hidden p-4 sm:p-5">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="flex items-start gap-3">
						<span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl {tier.isTrial ? 'bg-tray' : 'bg-lime-200'}">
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
							<p class="num text-sm text-ink-500">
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
								class="enter-pop slot-active flex min-h-[8.75rem] flex-col rounded-xl border border-forest-200 bg-forest-100 p-3"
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
								class="pressable group flex min-h-[8.75rem] flex-col items-start justify-between gap-2 rounded-xl border border-dashed border-line-strong bg-tray p-3 text-left hover:border-forest-400 hover:bg-forest-100"
							>
								<span class="grid h-9 w-9 place-items-center rounded-xl bg-card text-forest-600 ring-1 ring-line transition group-hover:bg-forest-600 group-hover:text-white">
									<Icon name="plus" size={17} stroke={2.2} />
								</span>
								<span class="block w-full">
									<span class="block text-[11px] font-semibold text-ink-500">Purchase slot</span>
									<span class="num block text-xs font-semibold leading-tight text-ink-600">{money(tier.price)}</span>
									<span class="block pt-0.5 text-sm font-bold leading-tight text-forest-700">
										Earn <span class="num">{money(tier.daily)}</span> a day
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
			class="enter-pop overscroll-contain fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[22px] border border-line bg-card p-5 shadow-[0_30px_60px_-24px_rgba(4,38,28,0.6)]"
		>
			<div class="flex items-start justify-between gap-3">
				<div class="flex items-center gap-3">
					<span class="grid h-11 w-11 place-items-center rounded-xl bg-lime-200">
						<PlotStages stage={stage[selected]} size={30} />
					</span>
					<div>
						<Dialog.Title class="text-lg leading-tight">Plant a {selectedTier.name} farm</Dialog.Title>
						<Dialog.Description class="mt-0.5 text-sm text-ink-500">{selectedTier.tagline}</Dialog.Description>
					</div>
				</div>
				<Dialog.Close
					type="button"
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

			<!-- Payment method card: real GKAS Pay-In checkout. -->
			<div class="mt-3 flex items-center gap-3 rounded-xl border border-line bg-tray p-3">
				<img
					src="/illustrations/credit-card.svg"
					alt=""
					width="96"
					height="64"
					class="h-12 w-auto shrink-0 object-contain"
				/>
				<div class="min-w-0">
					<p class="text-sm font-semibold text-ink-800">GCash / QRPh checkout</p>
					<p class="text-xs text-ink-500">
						You'll be sent to GKAS's secure payment page. The slot activates once payment is confirmed.
					</p>
				</div>
			</div>

			<form method="POST" action="?/buy" class="mt-4 flex gap-2" onsubmit={handleSubmit}>
				<input type="hidden" name="tier" value={selected} />
				<Dialog.Close
					type="button"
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
						Opening GCash…
					{:else}
						<Icon name="banknote" size={15} />
						Pay {money(selectedTier.price)}
					{/if}
				</button>
			</form>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
