<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { page, navigating } from '$app/state';
	import { money } from '#lib/format';
	import { TIER_BY_ID } from '#lib/config';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Brand from '#lib/components/Brand.svelte';
	import NotificationBell from '#lib/components/NotificationBell.svelte';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	let lastSettledKey = '';
	$effect(() => {
		const settled = data.settledPayments ?? [];
		if (settled.length === 0) return;
		const key = settled.map((row) => row.orderId).join(',');
		if (key === lastSettledKey) return;
		lastSettledKey = key;
		const names = settled.map((row) => TIER_BY_ID[row.tier]?.name ?? 'Farm');
		toast(
			'success',
			settled.length === 1
				? `Payment confirmed — ${names[0]} farm planted. First payout in 24 hours.`
				: `Payment confirmed — ${settled.length} farms planted. First payout in 24 hours.`
		);
	});

	const baseNav = [
		{ href: '/dashboard', label: 'Home', icon: 'grid' as const },
		{ href: '/farm', label: 'Farm', icon: 'sprout' as const },
		{ href: '/wallet', label: 'Wallet', icon: 'wallet' as const },
		{ href: '/invite', label: 'Invite', icon: 'users' as const }
	];

	const nav = baseNav;
	const mobileNav = baseNav;

	// Farm income lives in the header, once. Page headlines carry the rest.
	const earned = $derived(data.account?.earned ?? 0);
	const path = $derived(page.url.pathname);
	const busy = $derived(Boolean(navigating?.to));
	const desktopIndex = $derived(nav.findIndex((item) => item.href === path));
	const mobileIndex = $derived(mobileNav.findIndex((item) => item.href === path));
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

			<nav
				class="hidden items-center rounded-full border border-line bg-card p-1 shadow-[0_8px_20px_-16px_rgba(4,38,28,0.4)] sm:flex"
				aria-label="Main"
			>
				<div class="relative flex items-center">
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-forest-700 shadow-[0_6px_14px_-8px_rgba(4,38,28,0.7)] transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] {desktopIndex <
						0
							? 'opacity-0'
							: 'opacity-100'}"
						style="width: {100 / nav.length}%; transform: translateX({Math.max(0, desktopIndex) * 100}%)"
					></span>
					{#each nav as item}
						{@const active = path === item.href}
						<a
							href={item.href}
							aria-current={active ? 'page' : undefined}
							class="pressable relative z-10 inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold {active
								? 'text-white'
								: 'text-ink-500 hover:text-ink-900'}"
						>
							<Icon
								name={item.icon}
								size={15}
								stroke={active ? 2.1 : 1.8}
								class={active ? 'text-lime-400' : 'text-ink-400'}
							/>
							{item.label}
						</a>
					{/each}
				</div>
			</nav>

			<div class="flex items-center gap-1.5">
				<NotificationBell feed={data.notifications} />
				<a
					href="/wallet"
					aria-label="Earned balance: {money(earned)}"
					class="pressable inline-flex items-center gap-1.5 rounded-full border border-line bg-card py-1.5 pl-2.5 pr-3 shadow-[0_6px_16px_-14px_rgba(4,38,28,0.5)] hover:border-forest-400"
				>
					<span class="grid h-5 w-5 place-items-center rounded-full bg-forest-100 text-forest-600">
						<Icon name="coins" size={11} stroke={2} />
					</span>
					<span class="num text-xs font-semibold text-ink-900">{money(earned)}</span>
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

	<!-- Floating blurred emerald dock; white pill slides behind the active tab. -->
	<nav
		class="fixed inset-x-3 bottom-[calc(0.75rem_+_env(safe-area-inset-bottom))] z-30 sm:hidden"
		aria-label="Main"
	>
		<div
			class="relative rounded-full border border-white/15 bg-forest-800/70 p-1.5 shadow-[0_18px_40px_-18px_rgba(4,38,28,0.75)] backdrop-blur-xl"
		>
			<div class="relative flex items-center">
				<span
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-white shadow-[0_8px_18px_-10px_rgba(4,38,28,0.7)] transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] {mobileIndex <
					0
						? 'opacity-0'
						: 'opacity-100'}"
					style="width: {100 / mobileNav.length}%; transform: translateX({Math.max(0, mobileIndex) * 100}%)"
				></span>
				{#each mobileNav as item}
					{@const active = path === item.href}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class="pressable relative z-10 flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-colors duration-200 {active
							? 'text-forest-800'
							: 'text-white/70'}"
					>
						<span class="grid h-7 w-11 place-items-center rounded-full">
							<Icon name={item.icon} size={18} stroke={active ? 2.2 : 1.8} />
						</span>
						{item.label}
					</a>
				{/each}
			</div>
		</div>
	</nav>
</div>
