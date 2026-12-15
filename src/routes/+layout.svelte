<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
</script>

<svelte:head>
	<title>EarnValley</title>
	<meta name="description" content="Plant a farm. Get paid every day. Cash out every other day." />
	<meta name="theme-color" content="#07090c" />
</svelte:head>

{#if !data.bindingsReady}
	<div class="min-h-dvh grid place-items-center p-6">
		<div class="max-w-md rounded-2xl border border-amber-450/40 bg-amber-450/5 p-6">
			<p class="text-sm font-semibold text-amber-450">No database binding</p>
			<p class="mt-2 text-sm text-slate-300">
				The D1 binding <code class="rounded bg-ink-800 px-1">DB</code> is missing. Run
				<code class="rounded bg-ink-800 px-1">npm run dev</code> (which starts workerd and the local D1), or
				check <code class="rounded bg-ink-800 px-1">wrangler.jsonc</code>.
			</p>
		</div>
	</div>
{:else}
	{@render children()}
{/if}
