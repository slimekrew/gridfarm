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

<div class="min-h-dvh pb-[calc(7rem_+_env(safe-area-inset-bottom))] sm:pb-0">
	<a
		href="#main"
		class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-forest-700 focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
	>
		Skip to content
	</a>

	<header class="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
		<div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
			<Brand href="/dashboard" size="sm" />

			<nav class="hidden items-center gap-1 rounded-full border border-line bg-card p-1 shadow-[0_8px_20px_-16px_rgba(4,38,28,0.4)] sm:flex" aria-label="Main">
				{#each nav as item}
					{@const active = path === item.href}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class="pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold {active
							? 'bg-forest-700 text-white shadow-[0_6px_14px_-8px_rgba(4,38,28,0.7)]'
							: 'text-ink-500 hover:bg-tray hover:text-ink-900'}"
					>
						<Icon name={item.icon} size={15} stroke={active ? 2.1 : 1.8} class={active ? 'text-lime-400' : 'text-ink-400'} />
						{item.label}
					</a>
				{/each}
				{#if data.user.isAdmin}
					<a
						href="/admin"
						aria-current={path === '/admin' ? 'page' : undefined}
						class="pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold {path ===
						'/admin'
							? 'bg-honey-400 text-ink-950'
							: 'text-ink-500 hover:bg-tray hover:text-honey-600'}"
					>
						<Icon name="shield" size={15} />
						Payouts
					</a>
				{/if}
			</nav>

			<div class="flex items-center gap-1.5">
				<a
					href="/wallet"
					aria-label="Top-up credit: {money(credit)}"
					class="pressable inline-flex items-center gap-1.5 rounded-full border border-line bg-card py-1.5 pl-2.5 pr-3 shadow-[0_6px_16px_-14px_rgba(4,38,28,0.5)] hover:border-honey-400"
				>
					<span class="grid h-5 w-5 place-items-center rounded-full bg-honey-200 text-honey-600">
						<Icon name="banknote" size={11} stroke={2} />
					</span>
					<span class="num text-xs font-semibold text-ink-900">{money(credit)}</span>
				</a>
				<form method="POST" action="/logout">
					<button
						class="pressable inline-flex items-center gap-1.5 rounded-full p-2 text-ink-400 hover:bg-card hover:text-ink-900"
						type="submit"
						aria-label="Log out"
					>
						<Icon name="logout" size={16} />
					</button>
				</form>
			</div>
		</div>

		{#if busy}
			<div class="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden="true">
				<div class="nav-progress-bar h-full w-full bg-gradient-to-r from-transparent via-lime-500 to-transparent"></div>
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

	<!-- Floating emerald pill nav on phones, like the reference's dark dock. -->
	<nav
		class="fixed inset-x-3 bottom-[calc(0.75rem_+_env(safe-area-inset-bottom))] z-30 sm:hidden"
		aria-label="Main"
	>
		<div
			class="hero-card flex items-center justify-between rounded-full border border-white/10 p-1.5 pl-2 pr-2"
		>
			{#each nav as item}
				{@const active = path === item.href}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="pressable relative flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold {active
						? 'text-white'
						: 'text-white/60'}"
				>
					<span
						class="grid h-8 w-11 place-items-center rounded-full {active
							? 'bg-white text-forest-700'
							: 'text-white/70'}"
					>
						<Icon name={item.icon} size={18} stroke={active ? 2.2 : 1.8} />
					</span>
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
</div>
