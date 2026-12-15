<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { page } from '$app/state';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Brand from '#lib/components/Brand.svelte';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const nav = [
		{ href: '/dashboard', label: 'Dashboard', icon: 'grid' as const },
		{ href: '/farm', label: 'Farm', icon: 'sprout' as const },
		{ href: '/wallet', label: 'Wallet', icon: 'wallet' as const },
		{ href: '/bonus', label: 'Bonus', icon: 'gift' as const }
	];

	const balance = $derived(data.account?.available ?? 0);
</script>

<div class="min-h-dvh pb-24 sm:pb-0">
	<header class="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/85 backdrop-blur">
		<div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
			<Brand href="/dashboard" size="sm" />

			<nav class="hidden items-center gap-1 sm:flex">
				{#each nav as item}
					{@const active = page.url.pathname === item.href}
					<a
						href={item.href}
						class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition {active
							? 'bg-ink-800 text-white'
							: 'text-slate-400 hover:text-white'}"
					>
						<Icon name={item.icon} size={15} class={active ? 'text-mint-400' : 'text-slate-500'} />
						{item.label}
					</a>
				{/each}
				{#if data.user.isAdmin}
					<a
						href="/admin"
						class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition {page.url
							.pathname === '/admin'
							? 'bg-ink-800 text-white'
							: 'text-amber-450 hover:text-amber-450/80'}"
					>
						<Icon name="shield" size={15} />
						Payouts
					</a>
				{/if}
			</nav>

			<div class="flex items-center gap-2">
				<div class="rounded-lg border border-ink-700 bg-ink-900 px-3 py-1.5">
					<p class="label text-[10px]">Available</p>
					<p class="num text-sm font-semibold text-mint-400">{money(balance)}</p>
				</div>
				<form method="POST" action="/logout">
					<button
						class="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 px-3 py-2 text-xs font-medium text-slate-400 transition hover:text-white"
						type="submit"
					>
						<Icon name="logout" size={14} />
						<span class="hidden sm:inline">Log out</span>
					</button>
				</form>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-5xl px-4 py-6">
		{@render children()}
	</main>

	<nav class="fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 backdrop-blur sm:hidden">
		<div class="grid grid-cols-4">
			{#each nav as item}
				{@const active = page.url.pathname === item.href}
				<a
					href={item.href}
					class="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium {active
						? 'text-mint-400'
						: 'text-slate-500'}"
				>
					<Icon name={item.icon} size={19} stroke={active ? 2.1 : 1.6} />
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
</div>
