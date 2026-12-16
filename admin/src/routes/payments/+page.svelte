<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDateTime } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import AdminHeader from '../../lib/AdminHeader.svelte';
	import Pagination from '../../lib/Pagination.svelte';

	let { data }: { data: PageData } = $props();

	const statusTone: Record<string, string> = {
		PENDING: 'bg-honey-100 text-honey-600',
		PAID: 'bg-forest-100 text-forest-700',
		FULFILLED: 'bg-teal-200 text-forest-800',
		FAILED: 'bg-coral-100 text-coral-600',
		CANCELLED: 'bg-tray text-ink-500',
		EXPIRED: 'bg-tray text-ink-500'
	};

	function pretty(raw: string): string {
		try {
			return JSON.stringify(JSON.parse(raw), null, 2);
		} catch {
			return raw;
		}
	}

	function feeLabel(cents: number | null): string {
		if (cents === null || cents === undefined) return '—';
		return `₱${(cents / 100).toFixed(2)}`;
	}
</script>

<svelte:head>
	<title>Payments &amp; webhooks — EarnValley Admin</title>
</svelte:head>

<AdminHeader email={data.email} appUrl={data.appUrl} />

<main class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div>
		<h1 class="flex items-center gap-2.5 text-2xl">
			<span class="grid h-9 w-9 place-items-center rounded-xl bg-forest-100 text-forest-600">
				<Icon name="banknote" size={18} />
			</span>
			Payments &amp; webhooks
		</h1>
		<p class="mt-1.5 text-sm text-ink-500">
			GKAS pay-in orders and the raw webhook log. Orders: <span class="num font-medium text-ink-700">{data.orders.total}</span>
			· events: <span class="num font-medium text-ink-700">{data.events.total}</span>.
		</p>
	</div>

	{#if data.balance}
		<div class="panel p-4">
			{#if data.balance.ok}
				<p class="text-xs font-semibold uppercase tracking-wider text-ink-400">GKAS wallet</p>
				<div class="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
					<div>
						<p class="text-ink-500">Available</p>
						<p class="num text-lg font-semibold text-forest-700">{money(data.balance.data.balance)}</p>
					</div>
					<div>
						<p class="text-ink-500">Pending hold</p>
						<p class="num font-semibold">{money(data.balance.data.pendingBalance)}</p>
					</div>
					<div>
						<p class="text-ink-500">Total deposited</p>
						<p class="num font-semibold">{money(data.balance.data.totalDeposited)}</p>
					</div>
					<div>
						<p class="text-ink-500">Total withdrawn</p>
						<p class="num font-semibold">{money(data.balance.data.totalWithdrawn)}</p>
					</div>
				</div>
				<p class="mt-2 text-xs text-ink-400">{data.balance.data.businessName} · {data.balance.data.merchantId}</p>
			{:else}
				<p class="text-sm font-semibold text-coral-600">GKAS balance unavailable</p>
				<p class="mt-1 text-xs text-ink-500">{data.balance.code}: {data.balance.message}</p>
			{/if}
		</div>
	{/if}

	<section class="panel overflow-hidden">
		<div class="border-b border-line px-5 py-3.5">
			<h2 class="text-base font-semibold">Payment orders</h2>
			<p class="mt-0.5 text-xs text-ink-500">Farm checkouts, newest first. Pending orders expire after 15 minutes.</p>
		</div>
		{#if data.orders.rows.length === 0}
			<p class="px-5 py-8 text-center text-sm text-ink-400">No payment orders yet.</p>
		{:else}
			<ul class="divide-y divide-line">
				{#each data.orders.rows as row}
					<li class="px-5 py-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-2">
									<p class="num font-semibold">{money(row.amount)}</p>
									<span class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider {statusTone[row.status] ?? 'bg-tray text-ink-500'}">
										{row.status.toLowerCase()}
									</span>
									<span class="rounded-full border border-line-strong bg-tray px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-500">
										{row.tier ?? row.purpose}
									</span>
								</div>
								<p class="mt-1.5 text-sm text-ink-600">{row.email} · {row.id}</p>
								<p class="num text-xs text-ink-400">
									provider {row.providerOrderNo ?? '—'}{#if row.tradeNo} · trade {row.tradeNo}{/if}
								</p>
								<p class="num text-xs text-ink-400">
									created {shortDateTime(row.createdAt)} · expires {shortDateTime(row.expiresAt)}
									{#if row.paidAt} · paid {shortDateTime(row.paidAt)}{/if}
									{#if row.fulfilledAt} · fulfilled {shortDateTime(row.fulfilledAt)}{/if}
								</p>
								<p class="num text-xs text-ink-400">
									fee {feeLabel(row.merchantFeeCents)} · net {feeLabel(row.netCents)}
								</p>
								{#if row.error}
									<p class="mt-1 text-xs font-medium text-coral-600">{row.error}</p>
								{/if}
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<Pagination
			page={data.orders.page}
			pages={data.orders.pages}
			total={data.orders.total}
			basePath="/payments"
		/>
	</section>

	<section class="panel overflow-hidden">
		<div class="border-b border-line px-5 py-3.5">
			<h2 class="text-base font-semibold">Webhook log (raw)</h2>
			<p class="mt-0.5 text-xs text-ink-500">Every POST received at /api/webhooks/gkas, verified or not, newest first.</p>
		</div>
		{#if data.events.rows.length === 0}
			<p class="px-5 py-8 text-center text-sm text-ink-400">No webhook requests received yet.</p>
		{:else}
			<ul class="divide-y divide-line">
				{#each data.events.rows as ev}
					<li class="space-y-2 px-5 py-4">
						<div class="flex flex-wrap items-center gap-2">
							<span class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider {ev.verified
								? 'bg-forest-100 text-forest-700'
								: 'bg-coral-100 text-coral-600'}">
								{ev.verified ? 'signature valid' : 'signature invalid'}
							</span>
							{#if ev.event}
								<span class="rounded-full border border-line-strong bg-tray px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-500">
									{ev.event}
								</span>
							{/if}
							<span class="num text-xs font-medium text-ink-600">{ev.providerOrderNo ?? 'unknown order'}</span>
							<span class="num text-xs text-ink-400">{shortDateTime(ev.receivedAt)}</span>
						</div>
						<p class="break-all text-[11px] text-ink-400">sig: {ev.signature ?? '—'}</p>
						<details open>
							<summary class="cursor-pointer text-xs font-semibold text-ink-600">Raw payload</summary>
							<pre class="mt-1.5 overflow-x-auto rounded-lg border border-line bg-tray p-3 text-[11px] leading-relaxed text-ink-700">{pretty(ev.payload)}</pre>
						</details>
						{#if ev.headers}
							<details>
								<summary class="cursor-pointer text-xs font-semibold text-ink-600">Headers</summary>
								<pre class="mt-1.5 overflow-x-auto rounded-lg border border-line bg-tray p-3 text-[11px] leading-relaxed text-ink-700">{pretty(ev.headers)}</pre>
							</details>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		<Pagination
			page={data.events.page}
			pages={data.events.pages}
			total={data.events.total}
			basePath="/payments"
			pageParam="epage"
		/>
	</section>
</main>
