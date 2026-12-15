<script lang="ts">
	/**
	 * Live countdown to a payout window. Ticks once a second on the client only;
	 * the server renders the same string, so there is no hydration mismatch beyond
	 * a one-second drift.
	 */
	import { countdown } from '#lib/format';

	let { target, class: className = '' }: { target: number | null; class?: string } = $props();

	let now = $state(Date.now());

	$effect(() => {
		if (!target) return;
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});

	const label = $derived(countdown(target, now));
</script>

<span class="num {className}" title={target ? new Date(target).toLocaleString('en-PH') : undefined}>
	{label}
</span>
