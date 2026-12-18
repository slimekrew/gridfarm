<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { page } from '$app/state';
	import { money } from '#lib/format';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const nav = [
		{ href: '/', label: 'Promote', icon: 'share' as const },
		{ href: '/sales', label: 'My sales', icon: 'chart' as const },
		{ href: '/withdraw', label: 'Withdraw', icon: 'wallet' as const }
	];

	const path = $derived(page.url.pathname);
	const isActive = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));
</script>

<div class="min-h-dvh pb-10">
	<header class="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
		<div class="relative mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:flex-nowrap">
			<div class="flex items-center gap-2.5">
				<Brand href="/" size="sm" />
				<span class="hidden rounded-full border border-forest-200 bg-forest-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest-700 sm:inline">
					Affiliates
				</span>
			</div>

			<nav class="order-3 flex w-full items-center justify-center gap-1 overflow-x-auto rounded-full border border-line bg-card p-1 sm:absolute sm:left-1/2 sm:order-none sm:w-auto sm:-translate-x-1/2" aria-label="Affiliate">
				{#each nav as item}
					{@const active = isActive(item.href)}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold {active
							? 'bg-forest-700 text-white'
							: 'text-ink-500 hover:bg-tray hover:text-ink-900'}"
					>
						<Icon name={item.icon} size={13} stroke={active ? 2.1 : 1.8} class={active ? 'text-lime-400' : 'text-ink-400'} />
						{item.label}
					</a>
				{/each}
			</nav>

			<div class="flex items-center gap-1.5">
				<a
					href="/withdraw"
					class="pressable inline-flex items-center gap-1.5 rounded-full border border-line bg-card py-1.5 pl-2.5 pr-3 text-xs font-semibold text-ink-900 hover:border-forest-400"
				>
					<span class="grid h-5 w-5 place-items-center rounded-full bg-forest-100 text-forest-600">
						<Icon name="coins" size={11} stroke={2} />
					</span>
					<span class="num">{money(data.account?.earned ?? 0)}</span>
				</a>
				<span class="hidden max-w-[9rem] truncate text-xs font-medium text-ink-400 md:inline">{data.affiliate.username}</span>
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
	</header>

	<main class="mx-auto max-w-5xl px-4 py-5">
		{@render children()}
	</main>
</div>
