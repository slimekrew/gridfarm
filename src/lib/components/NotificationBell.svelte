<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { shortDateTime } from '#lib/format';
	import type { NotificationFeed, NotificationItem } from '#lib/notifications';

	let { feed }: { feed: NotificationFeed } = $props();

	let open = $state(false);
	let unread = $state(0);
	let seen = $state<NotificationItem[]>([]);

	// Refresh local state whenever the layout load delivers a fresh feed.
	$effect(() => {
		unread = feed.unread;
		seen = feed.items;
	});

	const badge = $derived(unread > 99 ? '99+' : String(unread));

	function toggle() {
		open = !open;
		if (open) markRead();
	}

	async function markRead() {
		if (unread === 0) return;
		// Clear the badge immediately; the POST is idempotent and safe to retry
		// on the next load if the network drops.
		const pending = unread;
		unread = 0;
		seen = seen.map((item) => ({ ...item, read: true }));
		try {
			const res = await fetch('/api/notifications/read', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: '{}'
			});
			if (!res.ok) unread = pending;
		} catch {
			unread = pending;
		}
	}

	function onKeydown(event: KeyboardEvent) {
		if (open && event.key === 'Escape') open = false;
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div class="relative">
	<button
		type="button"
		onclick={toggle}
		aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
		aria-expanded={open}
		aria-haspopup="dialog"
		class="pressable relative inline-flex items-center justify-center rounded-full p-2 text-ink-500 transition hover:bg-card hover:text-ink-900 {unread > 0
			? 'bg-card text-forest-700 shadow-[0_6px_16px_-12px_rgba(4,38,28,0.6)]'
			: ''}"
	>
		<Icon name="bell" size={17} stroke={unread > 0 ? 2 : 1.8} />
		{#if unread > 0}
			<span
				class="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-coral-500 px-1 text-[10px] font-bold leading-none text-white shadow-[0_4px_10px_-2px_rgba(217,72,67,0.9)] ring-2 ring-canvas"
			>
				{badge}
			</span>
		{/if}
	</button>

	{#if open}
		<button
			type="button"
			aria-label="Close notifications"
			tabindex="-1"
			class="fixed inset-0 z-40 cursor-default"
			onclick={() => (open = false)}
		></button>

		<div
			role="dialog"
			aria-label="Notifications"
			class="enter-pop fixed inset-x-3 top-[3.65rem] z-50 overflow-hidden rounded-2xl border border-white/15 bg-forest-900/95 shadow-[0_18px_40px_-18px_rgba(4,38,28,0.75)] backdrop-blur-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[22rem]"
		>
			<div class="flex items-center justify-between border-b border-white/10 bg-white/5 px-4 py-3">
				<h2 class="flex items-center gap-2 text-sm font-bold text-white">
					<span class="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-lime-400">
						<Icon name="bell" size={14} stroke={2} />
					</span>
					Notifications
				</h2>
				<button
					type="button"
					onclick={() => (open = false)}
					aria-label="Close notifications"
					class="pressable grid h-7 w-7 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
				>
					<Icon name="x" size={14} />
				</button>
			</div>

			<div class="max-h-[min(26rem,60vh)] overflow-y-auto p-2">
				{#if seen.length === 0}
					<div class="flex flex-col items-center gap-2 px-4 py-8 text-center">
						<span class="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white/50">
							<Icon name="bell" size={18} />
						</span>
						<p class="text-sm font-semibold text-white">You're all caught up</p>
						<p class="text-xs text-white/55">New announcements from EarnValley will appear here.</p>
					</div>
				{:else}
					<ul class="space-y-1.5">
						{#each seen as item (item.id)}
							<li class="rounded-xl border border-white/10 bg-white/10 px-3.5 py-3 backdrop-blur-sm">
								<div class="flex items-start justify-between gap-2">
									<p class="text-sm font-bold leading-snug text-white">{item.title}</p>
									{#if !item.read}
										<span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-lime-400" aria-label="Unread"></span>
									{/if}
								</div>
								<p class="mt-1 whitespace-pre-line text-xs leading-relaxed text-white/75">{item.body}</p>
								<p class="mt-2 text-[10px] font-medium uppercase tracking-wide text-white/45">
									{shortDateTime(item.createdAt)}
								</p>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
	{/if}
</div>
