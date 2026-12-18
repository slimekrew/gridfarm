<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money, shortDate, shortDateTime } from '#lib/format';
	import { AFFILIATE } from '#lib/affiliates';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import AdminHeader from '../../lib/AdminHeader.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let rejectId = $state<string | null>(null);
	let lastUsername = $state('');

	const totalSales = $derived(data.affiliates.reduce((n, a) => n + a.salesCount, 0));
	const totalCommission = $derived(data.affiliates.reduce((n, a) => n + a.commissionEarned, 0));
	const openRequests = $derived(
		data.withdrawals.filter((w) => w.status === 'REQUESTED' || w.status === 'PROCESSING').length
	);

	const statusTone: Record<string, string> = {
		REQUESTED: 'bg-honey-100 text-honey-600',
		PROCESSING: 'bg-forest-100 text-forest-700',
		SENT: 'bg-teal-200 text-forest-800',
		REJECTED: 'bg-coral-100 text-coral-600',
		CANCELLED: 'bg-tray text-ink-500'
	};

	const outcome = $derived(form as {
		error?: string;
		username?: string;
		referralCode?: string;
		created?: boolean;
		advanced?: boolean;
		status?: string;
	} | null);

	$effect(() => {
		if (!outcome) return;
		if (outcome.error) {
			toast('error', outcome.error);
			if (outcome.username) lastUsername = outcome.username;
		} else if (outcome.created) {
			toast('success', `Affiliate ${outcome.username} created — code ${outcome.referralCode}.`);
			lastUsername = '';
		} else if (outcome.advanced) {
			toast('success', `Affiliate withdrawal marked ${outcome.status?.toLowerCase()}.`);
			rejectId = null;
		}
	});
</script>

<svelte:head>
	<title>Affiliates — EarnValley Admin</title>
</svelte:head>

<AdminHeader email={data.email} appUrl={data.appUrl} />

<main class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div>
		<h1 class="flex items-center gap-2.5 text-2xl">
			<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200 text-forest-700">
				<Icon name="users" size={18} />
			</span>
			Affiliates
		</h1>
		<p class="mt-1.5 max-w-2xl text-sm text-ink-500">
			Create external promoter accounts. They log in at
			<span class="font-medium text-ink-700">affi.earnvalley.xyz</span> and earn
			<span class="font-medium text-ink-700">{AFFILIATE.percentLabel}</span> of every farm bought through their link.
		</p>
	</div>

	<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
		<div class="panel p-3.5">
			<p class="label text-[10px]">Affiliates</p>
			<p class="num mt-1 text-xl font-semibold">{data.affiliates.length}</p>
		</div>
		<div class="panel p-3.5">
			<p class="label text-[10px]">Sales</p>
			<p class="num mt-1 text-xl font-semibold">{totalSales}</p>
		</div>
		<div class="rounded-[14px] border border-forest-200 bg-forest-100 p-3.5">
			<p class="label text-[10px] text-forest-600">Commissions</p>
			<p class="num mt-1 text-xl font-semibold text-forest-700">{money(totalCommission)}</p>
		</div>
		<div class="rounded-[14px] border border-honey-300 bg-honey-100 p-3.5">
			<p class="label text-[10px] text-honey-600">Open payouts</p>
			<p class="num mt-1 text-xl font-semibold text-honey-600">{openRequests}</p>
		</div>
	</div>

	<div class="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
		<form method="POST" action="?/create" class="panel h-fit space-y-4 p-5">
			<div>
				<h2 class="flex items-center gap-2 text-lg">
					<span class="grid h-8 w-8 place-items-center rounded-xl bg-forest-100 text-forest-600">
						<Icon name="plus" size={16} />
					</span>
					New affiliate
				</h2>
				<p class="mt-1.5 text-xs text-ink-500">Create the login, then send them the username and password yourself.</p>
			</div>

			<label class="block">
				<span class="mb-1.5 block text-sm font-medium text-ink-700">Username</span>
				<input
					name="username"
					type="text"
					required
					minlength="3"
					maxlength="30"
					autocomplete="off"
					spellcheck="false"
					value={lastUsername}
					placeholder="e.g. juanpromo"
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				/>
			</label>

			<label class="block">
				<span class="mb-1.5 block text-sm font-medium text-ink-700">Password</span>
				<input
					name="password"
					type="password"
					required
					minlength="8"
					autocomplete="new-password"
					placeholder="At least 8 characters"
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				/>
			</label>

			<button
				type="submit"
				class="pressable inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-forest-700 px-4 py-3 text-sm font-bold text-white hover:bg-forest-600"
			>
				<Icon name="check" size={15} />
				Create affiliate account
			</button>
		</form>

		<section class="panel h-fit p-5">
			<div class="flex items-start justify-between gap-2">
				<div>
					<h2 class="flex items-center gap-2 text-lg">
						<span class="grid h-8 w-8 place-items-center rounded-xl bg-honey-100 text-honey-600">
							<Icon name="banknote" size={16} />
						</span>
						Withdrawal requests
					</h2>
					<p class="mt-1.5 text-xs text-ink-500">Mark processing first, then Pay now sends via GKAS automatically. Reject returns the held balance.</p>
				</div>
				<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">{data.withdrawals.length}</span>
			</div>

			{#if data.withdrawals.length === 0}
				<div class="mt-4 rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-ink-400">
					No affiliate withdrawal requests yet.
				</div>
			{:else}
				<ul class="mt-4 divide-y divide-line">
					{#each data.withdrawals as row (row.id)}
						<li class="py-3.5 first:pt-0 last:pb-0">
							<div class="flex flex-wrap items-start justify-between gap-3">
								<div class="min-w-0">
									<div class="flex flex-wrap items-center gap-2">
										<p class="num font-semibold">{money(row.amount)}</p>
										<span class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider {statusTone[row.status] ?? 'bg-tray text-ink-500'}">{row.status.toLowerCase()}</span>
										<span class="rounded-full border border-line-strong bg-tray px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-500">{row.bankCode}</span>
									</div>
									<p class="mt-1 text-sm text-ink-700">
										<span class="font-semibold">{row.username}</span> → <span class="num">{row.destination}</span>
										{#if row.payoutName}<span class="text-ink-500"> · {row.payoutName}</span>{/if}
									</p>
									<p class="num text-xs text-ink-400">
										net {money(row.net)} · fee {money(row.fee)} · {shortDateTime(row.createdAt)}
									</p>
									{#if row.providerOrderNo}
										<p class="num text-xs text-ink-500">GKAS order {row.providerOrderNo}</p>
									{/if}
									{#if row.payoutError}
										<p class="mt-1 text-xs font-medium text-coral-600">{row.payoutError}</p>
									{/if}
								</div>

								{#if row.status === 'REQUESTED' || row.status === 'PROCESSING'}
									<div class="flex flex-wrap items-center gap-2">
										{#if row.status === 'REQUESTED'}
											<form method="POST" action="?/advance">
												<input type="hidden" name="id" value={row.id} />
												<input type="hidden" name="action" value="approve" />
												<button class="pressable inline-flex items-center gap-1 rounded-full bg-tray px-3 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-line hover:bg-forest-100 hover:text-forest-700" type="submit">
													<Icon name="check" size={12} /> Mark processing
												</button>
											</form>
										{/if}
										{#if row.status === 'PROCESSING' && !row.providerOrderNo}
											<form method="POST" action="?/advance">
												<input type="hidden" name="id" value={row.id} />
												<input type="hidden" name="action" value="pay" />
												<button class="pressable inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-3 py-1.5 text-xs font-bold text-white hover:brightness-105" type="submit">
													<Icon name="arrow-up-right" size={12} /> Pay now
												</button>
											</form>
											<form method="POST" action="?/advance">
												<input type="hidden" name="id" value={row.id} />
												<input type="hidden" name="action" value="send" />
												<button class="pressable inline-flex items-center gap-1 rounded-full border border-line-strong bg-card px-3 py-1.5 text-xs font-semibold text-ink-700 hover:border-forest-400" type="submit">
													<Icon name="check" size={12} /> Mark sent manual
												</button>
											</form>
										{/if}
										{#if row.status === 'PROCESSING' && row.providerOrderNo}
											<span class="rounded-full bg-forest-100 px-3 py-1.5 text-xs font-semibold text-forest-700">GKAS payout pending</span>
										{/if}
										{#if rejectId === row.id}
											<form method="POST" action="?/advance" class="inline-flex items-center gap-1.5">
												<input type="hidden" name="id" value={row.id} />
												<input type="hidden" name="action" value="reject" />
												<button class="pressable inline-flex items-center gap-1 rounded-full bg-coral-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-coral-600" type="submit">
													<Icon name="x" size={12} /> Confirm reject
												</button>
												<button type="button" onclick={() => (rejectId = null)} class="pressable rounded-full px-2.5 py-1.5 text-xs font-semibold text-ink-500 hover:bg-tray">Cancel</button>
											</form>
										{:else if !row.providerOrderNo}
											<button type="button" onclick={() => (rejectId = row.id)} class="pressable inline-flex items-center gap-1 rounded-full border border-coral-300 px-3 py-1.5 text-xs font-semibold text-coral-600 hover:bg-coral-100">
												<Icon name="x" size={12} /> Reject
											</button>
										{/if}
									</div>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section class="space-y-3">
		<div class="flex items-end justify-between gap-2">
			<div>
				<h2 class="text-lg">All affiliates &amp; sales</h2>
				<p class="mt-0.5 text-xs text-ink-500">Every promoter account with their link, balance, and farm sales.</p>
			</div>
		</div>

		{#if data.affiliates.length === 0}
			<div class="panel px-5 py-10 text-center text-sm text-ink-400">No affiliate accounts yet. Create the first one above.</div>
		{:else}
			<ul class="space-y-3">
				{#each data.affiliates as affiliate (affiliate.id)}
					<li class="panel p-4 sm:p-5">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-2">
									<p class="text-base font-bold text-ink-900">{affiliate.username}</p>
									<span class="num rounded-full border border-forest-200 bg-forest-100 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-forest-700">{affiliate.referralCode}</span>
								</div>
								<p class="num mt-1 break-all text-xs text-ink-400">
									{data.appUrl}/register?ref={affiliate.referralCode} · joined {shortDate(affiliate.createdAt)}
								</p>
							</div>
							<div class="flex flex-wrap gap-1.5">
								<a
									href="{data.appUrl}/register?ref={affiliate.referralCode}"
									target="_blank"
									rel="noopener noreferrer"
									class="pressable inline-flex items-center gap-1 rounded-full border border-line-strong bg-card px-2.5 py-1 text-[11px] font-semibold text-ink-600 hover:border-forest-400"
								>
									<Icon name="link" size={11} /> Open link
								</a>
							</div>
						</div>

						<div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Sales</p>
								<p class="num mt-0.5 text-sm font-semibold">{affiliate.salesCount}</p>
							</div>
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Sales volume</p>
								<p class="num mt-0.5 text-sm font-semibold">{money(affiliate.salesVolume)}</p>
							</div>
							<div class="rounded-xl border border-forest-200 bg-forest-100 px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-forest-600">Commission</p>
								<p class="num mt-0.5 text-sm font-semibold text-forest-700">{money(affiliate.commissionEarned)}</p>
							</div>
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Balance</p>
								<p class="num mt-0.5 text-sm font-semibold">{money(affiliate.earned)}</p>
							</div>
							<div class="rounded-xl border border-honey-300 bg-honey-100 px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-honey-600">Held</p>
								<p class="num mt-0.5 text-sm font-semibold text-honey-600">{money(affiliate.held)}</p>
							</div>
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Withdrawn</p>
								<p class="num mt-0.5 text-sm font-semibold">{money(affiliate.lifetimeWithdrawn)}</p>
							</div>
						</div>

						{#if affiliate.sales.length > 0}
							<details class="group mt-3">
								<summary class="cursor-pointer list-none text-xs font-semibold text-forest-700 hover:text-forest-600">
									Show {affiliate.sales.length} sale{affiliate.sales.length === 1 ? '' : 's'}
								</summary>
								<ul class="mt-2 divide-y divide-line rounded-xl border border-line bg-tray/60 px-3">
									{#each affiliate.sales as sale (sale.id)}
										<li class="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
											<div class="min-w-0">
												<p class="truncate font-semibold text-ink-800">{sale.buyer} · {sale.tierName}</p>
												<p class="num text-[11px] text-ink-400">{shortDateTime(sale.createdAt)} · farm price {money(sale.price)}</p>
											</div>
											<span class="num shrink-0 rounded-full bg-forest-100 px-2 py-0.5 text-[11px] font-bold text-forest-700">+{money(sale.amount)}</span>
										</li>
									{/each}
								</ul>
							</details>
						{:else}
							<p class="mt-3 text-xs text-ink-400">No sales yet.</p>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>
