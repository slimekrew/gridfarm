<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import ToastHost from '#lib/components/ToastHost.svelte';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
</script>

<ToastHost />

<svelte:head>
	<title>Payout desk — EarnValley Admin</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

{#if !data.bindingsReady}
	<div class="grid min-h-dvh place-items-center p-6">
		<div class="max-w-md rounded-[20px] border border-honey-300 bg-card p-6 shadow-[0_16px_36px_-26px_rgba(4,38,28,0.4)]">
			<p class="text-sm font-semibold text-honey-600">No database binding</p>
			<p class="mt-2 text-sm text-ink-500">
				The D1 binding <code class="rounded bg-tray px-1">DB</code> is missing from the admin worker.
			</p>
		</div>
	</div>
{:else}
	{@render children()}
{/if}
