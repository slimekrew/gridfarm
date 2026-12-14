<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { page } from '$app/state';
	import { money } from '$lib/format';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const nav = [
		{ href: '/dashboard', label: 'Dashboard' },
		{ href: '/farm', label: 'Farm' },
		{ href: '/wallet', label: 'Wallet' },
		{ href: '/bonus', label: 'Bonus' }
	];

	const balance = $derived(data.account?.available ?? 0);
</script>

<div class="min-h-dvh pb-24 sm:pb-0">
	<header class="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/85 backdrop-blur">
		<div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
			<a href="/dashboard" class="flex items-center gap-2">
				<div class="grid h-8 w-8 place-items-center rounded-lg bg-mint-500 text-sm font-black text-ink-950">G</div>
				<span class="hidden font-bold tracking-tight sm:block">GridFarm</span>
			</a>

			<nav class="hidden items-center gap-1 sm:flex">
				{#each nav as item}
					<a
						href={item.href}
						class="rounded-lg px-3 py-2 text-sm font-medium {page.url.pathname === item.href
							? 'bg-ink-800 text-white'
							: 'text-slate-400 hover:text-white'}"
					>
						{item.label}
					</a>
				{/each}
				{#if data.user.isAdmin}
					<a
						href="/admin"
						class="rounded-lg px-3 py-2 text-sm font-medium {page.url.pathname === '/admin'
							? 'bg-ink-800 text-white'
							: 'text-amber-450 hover:text-amber-450/80'}"
					>
						Payouts
					</a>
				{/if}
			</nav>

			<div class="flex items-center gap-2">
				<div class="rounded-lg border border-ink-700 bg-ink-900 px-3 py-1.5">
					<p class="text-[10px] uppercase tracking-wider text-slate-500">Available</p>
					<p class="text-sm font-bold text-mint-400">{money(balance)}</p>
				</div>
				<form method="POST" action="/logout">
					<button class="rounded-lg border border-ink-700 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white" type="submit">
						Log out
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
				<a
					href={item.href}
					class="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium {page.url.pathname === item.href
						? 'text-mint-400'
						: 'text-slate-500'}"
				>
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
</div>
