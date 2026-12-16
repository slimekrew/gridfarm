<script lang="ts">
	/**
	 * Live H:M:S boxes ticking once a second for a farm's next payout.
	 * Server and first client render agree on the initial tick.
	 */
	let { target }: { target: number | null } = $props();

	let now = $state(Date.now());

	$effect(() => {
		if (!target) return;
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});

	const parts = $derived.by(() => {
		if (!target) return null;
		const ms = Math.max(0, target - now);
		const total = Math.floor(ms / 1000);
		return {
			h: String(Math.floor(total / 3600)).padStart(2, '0'),
			m: String(Math.floor((total % 3600) / 60)).padStart(2, '0'),
			s: String(total % 60).padStart(2, '0')
		};
	});
</script>

{#if parts}
	<div class="mt-1 grid grid-cols-3 gap-1 text-center">
		<div class="rounded-lg bg-card/80 px-0.5 py-1 ring-1 ring-line">
			<span class="num block text-[13px] font-bold leading-none text-forest-700">{parts.h}</span>
			<span class="mt-0.5 block text-[8px] font-semibold uppercase tracking-wide text-ink-400">Hour</span>
		</div>
		<div class="rounded-lg bg-card/80 px-0.5 py-1 ring-1 ring-line">
			<span class="num block text-[13px] font-bold leading-none text-forest-700">{parts.m}</span>
			<span class="mt-0.5 block text-[8px] font-semibold uppercase tracking-wide text-ink-400">Min</span>
		</div>
		<div class="rounded-lg bg-card/80 px-0.5 py-1 ring-1 ring-line">
			<span class="num block text-[13px] font-bold leading-none text-forest-700">{parts.s}</span>
			<span class="mt-0.5 block text-[8px] font-semibold uppercase tracking-wide text-ink-400">Sec</span>
		</div>
	</div>
{:else}
	<p class="mt-1 text-[11px] font-semibold text-ink-400">Settling…</p>
{/if}
