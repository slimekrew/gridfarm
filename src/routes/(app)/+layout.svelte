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

	// Top-up money lives in the header; farm income is the headline inside the page.
	const credit = $derived(data.account?.credit ?? 0);
	const path = $derived(page.url.pathname);
	const busy = $derived(Boolean(navigating?.to));
</script>

<div class="min-h-dvh pb-24 sm:pb-0">
	<header class="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/80 backdrop-blur-xl">
		<div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
			<Brand href="/dashboard" size="sm" />

			<nav class="hidden items-center gap-0.5 sm:flex">
				{#each nav as item}
					{@const active = path === item.href}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class="pressable relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium {active
							? 'bg-ink-800 text-white'
							: 'text-slate-400 hover:bg-ink-900 hover:text-white'}"
					>
						<Icon
							name={item.icon}
							size={15}
							stroke={active ? 2.1 : 1.75}
							class={active ? 'text-mint-400' : 'text-slate-500'}
						/>
						{item.label}
						{#if active}
							<span class="enter-fade absolute inset-x-3 -bottom-[1px] h-0.5 rounded-full bg-mint-400"></span>
						{/if}
					</a>
				{/each}
				{#if data.user.isAdmin}
					<a
						href="/admin"
						aria-current={path === '/admin' ? 'page' : undefined}
						class="pressable inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium {path ===
						'/admin'
							? 'bg-ink-800 text-white'
							: 'text-amber-450/80 hover:bg-ink-900 hover:text-amber-450'}"
					>
						<Icon name="shield" size={15} />
						Payouts
					</a>
				{/if}
			</nav>

			<div class="flex items-center gap-2">
				<a
					href="/wallet"
					class="pressable group rounded-xl border border-ink-700 bg-ink-900 px-3 py-1.5 hover:border-mint-500/50"
					title="Top-up credit"
				>
					<p class="label flex items-center gap-1 text-[10px]">
						<Icon name="banknote" size={10} class="text-slate-500" />
						Credit
					</p>
					<p class="num text-sm font-semibold text-mint-400">{money(credit)}</p>
				</a>
				<form method="POST" action="/logout">
					<button
						class="pressable inline-flex items-center gap-1.5 rounded-lg border border-ink-700 px-3 py-2 text-xs font-medium text-slate-400 hover:border-ink-600 hover:text-white"
						type="submit"
					>
						<Icon name="logout" size={14} />
						<span class="hidden sm:inline">Log out</span>
					</button>
				</form>
			</div>
		</div>

		<!-- Route-level loading bar. Only visible while a navigation is in flight. -->
		{#if busy}
			<div class="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
				<div class="nav-progress-bar h-full w-full bg-gradient-to-r from-transparent via-mint-400 to-transparent"></div>
			</div>
		{/if}
	</header>

	<main class="mx-auto max-w-5xl px-4 py-6">
		{#key path}
			<div class="enter">
				{@render children()}
			</div>
		{/key}
	</main>

	<nav class="fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden">
		<div class="grid grid-cols-4">
			{#each nav as item}
				{@const active = path === item.href}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="pressable flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium {active
						? 'text-mint-400'
						: 'text-slate-500'}"
				>
					<span
						class="grid h-7 w-9 place-items-center rounded-lg {active ? 'bg-mint-500/10' : ''}"
					>
						<Icon name={item.icon} size={19} stroke={active ? 2.1 : 1.6} />
					</span>
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
</div>
