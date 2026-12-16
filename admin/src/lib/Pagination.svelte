<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';

	let {
		page,
		pages,
		total,
		basePath,
		status,
		pageParam = 'page'
	}: {
		page: number;
		pages: number;
		total: number;
		basePath: string;
		status?: string;
		pageParam?: string;
	} = $props();

	function hrefFor(target: number): string {
		const params = new URLSearchParams();
		if (target > 1) params.set(pageParam, String(target));
		if (status && status !== 'ALL') params.set('status', status);
		const query = params.toString();
		return query ? `${basePath}?${query}` : basePath;
	}

	const windowPages = $derived.by(() => {
		const start = Math.max(1, Math.min(page - 2, pages - 4));
		const end = Math.min(pages, start + 4);
		const list: number[] = [];
		for (let i = start; i <= end; i++) list.push(i);
		return list;
	});
</script>

<div class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5">
	<p class="num text-xs text-ink-400">
		Page {page} of {pages} · {total} total · max 10 per page
	</p>
	<div class="flex items-center gap-1">
		{#if page > 1}
			<a
				href={hrefFor(page - 1)}
				class="pressable inline-flex items-center gap-1 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink-700 hover:border-forest-400"
			>
				<Icon name="chevron-right" size={12} class="rotate-180" />
				Prev
			</a>
		{:else}
			<span class="inline-flex items-center gap-1 rounded-full border border-line bg-tray px-3 py-1.5 text-xs font-semibold text-ink-300">
				<Icon name="chevron-right" size={12} class="rotate-180" />
				Prev
			</span>
		{/if}

		{#each windowPages as p}
			{#if p === page}
				<span class="num grid h-7 min-w-7 place-items-center rounded-full bg-forest-700 px-2 text-xs font-bold text-white">{p}</span>
			{:else}
				<a
					href={hrefFor(p)}
					class="num pressable grid h-7 min-w-7 place-items-center rounded-full border border-line bg-card px-2 text-xs font-semibold text-ink-600 hover:border-forest-400"
				>{p}</a>
			{/if}
		{/each}

		{#if page < pages}
			<a
				href={hrefFor(page + 1)}
				class="pressable inline-flex items-center gap-1 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink-700 hover:border-forest-400"
			>
				Next
				<Icon name="chevron-right" size={12} />
			</a>
		{:else}
			<span class="inline-flex items-center gap-1 rounded-full border border-line bg-tray px-3 py-1.5 text-xs font-semibold text-ink-300">
				Next
				<Icon name="chevron-right" size={12} />
			</span>
		{/if}
	</div>
</div>
