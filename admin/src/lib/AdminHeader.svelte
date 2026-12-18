<script lang="ts">
	import { page } from '$app/state';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { email, appUrl }: { email: string | null; appUrl: string } = $props();

	const links = [
		{ href: '/', label: 'Payouts', icon: 'banknote' as const },
		{ href: '/withdrawals', label: 'Withdrawals', icon: 'receipt' as const },
		{ href: '/users', label: 'Users', icon: 'users' as const },
		{ href: '/affiliates', label: 'Affiliates', icon: 'users' as const },
		{ href: '/payments', label: 'Payments', icon: 'banknote' as const },
		{ href: '/popup', label: 'Popup', icon: 'sparkles' as const },
		{ href: '/notifications', label: 'Notifs', icon: 'bell' as const }
	];

	const path = $derived(page.url.pathname);
	const isActive = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));
</script>

<header class="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
	<div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
		<div class="flex items-center gap-3">
			<Brand href="/" size="sm" />
			<span class="hidden rounded-full border border-honey-300 bg-honey-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-honey-600 sm:inline">
				Admin
			</span>
		</div>

		<nav class="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-full border border-line bg-card p-1 sm:order-none sm:w-auto" aria-label="Admin">
			{#each links as link}
				{@const active = isActive(link.href)}
				<a
					href={link.href}
					aria-current={active ? 'page' : undefined}
					class="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold {active
						? 'bg-forest-700 text-white'
						: 'text-ink-500 hover:bg-tray hover:text-ink-900'}"
				>
					<Icon name={link.icon} size={13} stroke={active ? 2.1 : 1.8} class={active ? 'text-lime-400' : 'text-ink-400'} />
					{link.label}
				</a>
			{/each}
		</nav>

		<div class="flex items-center gap-1.5">
			{#if email}
				<span class="hidden text-xs font-medium text-ink-400 md:inline">{email}</span>
			{/if}
			<a
				href={appUrl + '/dashboard'}
				class="pressable inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-3.5 py-2 text-xs font-semibold text-ink-700 hover:border-forest-400"
			>
				<Icon name="grid" size={14} class="text-ink-400" />
				<span class="hidden sm:inline">Back to app</span>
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
</header>
