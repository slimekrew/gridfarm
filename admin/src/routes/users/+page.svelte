<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDate } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import AdminHeader from '../../lib/AdminHeader.svelte';
	import Pagination from '../../lib/Pagination.svelte';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Users — EarnValley Admin</title>
</svelte:head>

<AdminHeader email={data.email} appUrl={data.appUrl} />

<main class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div>
		<h1 class="flex items-center gap-2.5 text-2xl">
			<span class="grid h-9 w-9 place-items-center rounded-xl bg-honey-100 text-honey-600">
				<Icon name="users" size={18} />
			</span>
			Users &amp; balances
		</h1>
		<p class="mt-1.5 text-sm text-ink-500">
			Every account with its available, earned, and held balances.
			<span class="num font-medium text-ink-700">{data.users.total}</span> total · 10 per page.
		</p>
	</div>

	<div class="panel overflow-hidden">
		{#if data.users.rows.length === 0}
			<p class="px-5 py-8 text-center text-sm text-ink-400">No users found.</p>
		{:else}
			<ul class="divide-y divide-line">
				{#each data.users.rows as user}
					<li class="px-5 py-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-2">
									<p class="truncate text-sm font-semibold">{user.email}</p>
									{#if user.isAdmin}
										<span class="rounded-full border border-honey-300 bg-honey-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-honey-600">admin</span>
									{/if}
								</div>
								<p class="num mt-1 break-all text-xs text-ink-400">{user.id} · joined {shortDate(user.createdAt)}</p>
							</div>
							<p class="num shrink-0 rounded-full bg-tray px-2.5 py-1 text-xs font-semibold text-ink-600">
								{user.activeFarms} active {user.activeFarms === 1 ? 'farm' : 'farms'}
							</p>
						</div>

						<div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Available</p>
								<p class="num mt-0.5 text-sm font-semibold">{money(user.available)}</p>
							</div>
							<div class="rounded-xl border border-forest-200 bg-forest-100 px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-forest-600">Earned</p>
								<p class="num mt-0.5 text-sm font-semibold text-forest-700">{money(user.earned)}</p>
							</div>
							<div class="rounded-xl border border-honey-300 bg-honey-100 px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-honey-600">Held</p>
								<p class="num mt-0.5 text-sm font-semibold text-honey-600">{money(user.held)}</p>
							</div>
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Lifetime earned</p>
								<p class="num mt-0.5 text-sm font-semibold">{money(user.lifetimeEarned)}</p>
							</div>
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Lifetime deposited</p>
								<p class="num mt-0.5 text-sm font-semibold">{money(user.lifetimeDeposited)}</p>
							</div>
							<div class="rounded-xl border border-line bg-tray px-3 py-2">
								<p class="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Lifetime withdrawn</p>
								<p class="num mt-0.5 text-sm font-semibold">{money(user.lifetimeWithdrawn)}</p>
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<Pagination page={data.users.page} pages={data.users.pages} total={data.users.total} basePath="/users" />
	</div>
</main>
