<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { page, navigating } from '$app/state';
	import { money } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import Brand from '#lib/components/Brand.svelte';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const nav = [
		{ href: '/dashboard', label: 'Home', icon: 'grid' as const },
		{ href: '/farm', label: 'Farm', icon: 'sprout' as const },
		{ href: '/wallet', label: 'Wallet', icon: 'wallet' as const },
		{ href: '/invite', label: 'Invite', icon: 'users' as const }
	];

	// Top-up money lives in the header, once. Farm income is the page headline.
	const credit = $derived(data.account?.credit ?? 0);
	const path = $derived(page.url.pathname);
	const busy = $derived(Boolean(navigating?.to));
</script>

<div class="min-h-dvh pb-[calc(6.5rem_+_env(safe-area-inset-bottom))] sm:pb-0">
	<a
		href="#main"
		class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-mint-500 focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-ink-950"
	>
		Skip to content
	</a>

	<header class="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/85 backdrop-blur-xl">
		<div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
			<Brand href="/dashboard" size="sm" />

			<nav class="hidden items-center gap-0.5 sm:flex" aria-label="Main">
				{#each nav as item}
					{@const active = path === item.href}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class="pressable relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium {active
							? 'text-white'
							: 'text-moss-400 hover:bg-ink-900 hover:text-white'}"
					>
						<Icon
							name={item.icon}
							size={15}
							stroke={active ? 2.1 : 1.75}
							class={active ? 'text-mint-400' : 'text-moss-500'}
						/>
						{item.label}
					</a>
				{/each}
				{#if data.user.isAdmin}
					<a
						href="/admin"
						aria-current={path === '/admin' ? 'page' : undefined}
						class="pressable inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium {path ===
						'/admin'
							? 'text-white'
							: 'text-gold-400/80 hover:bg-ink-900 hover:text-gold-300'}"
					>
						<Icon name="shield" size={15} />
						Payouts
					</a>
				{/if}
			</nav>

			<div class="flex items-center gap-1.5">
				<!-- Passive balance, so it reads as a chip, not a button. -->
				<a
					href="/wallet"
					aria-label="Top-up credit: {money(credit)}"
					class="pressable group inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-900/80 py-1 pl-2 pr-2.5 hover:border-gold-400/50"
				>
					<Icon name="banknote" size={12} class="text-gold-400/80" />
					<span class="num text-xs font-semibold text-gold-300">{money(credit)}</span>
				</a>
				<form method="POST" action="/logout">
					<button
						class="pressable inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-moss-400 hover:bg-ink-900 hover:text-white"
						type="submit"
						aria-label="Log out"
					>
						<Icon name="logout" size={15} />
					</button>
				</form>
			</div>
		</div>

		{#if busy}
			<div class="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden="true">
				<div class="nav-progress-bar h-full w-full bg-gradient-to-r from-transparent via-mint-400 to-transparent"></div>
			</div>
		{/if}
	</header>

	<main id="main" class="mx-auto max-w-5xl px-4 py-5">
		{#key path}
			<div class="enter">
				{@render children()}
			</div>
		{/key}
	</main>

	<nav
		class="fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
		aria-label="Main"
	>
		<div class="grid grid-cols-4">
			{#each nav as item}
				{@const active = path === item.href}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="pressable relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium {active
						? 'text-mint-400'
						: 'text-moss-500'}"
				>
					{#if active}
						<span class="absolute inset-x-5 top-0 h-0.5 rounded-full bg-mint-400"></span>
					{/if}
					<span class="grid h-7 w-9 place-items-center rounded-lg {active ? 'bg-mint-500/10' : ''}">
						<Icon name={item.icon} size={19} stroke={active ? 2.1 : 1.6} />
					</span>
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
</div>
