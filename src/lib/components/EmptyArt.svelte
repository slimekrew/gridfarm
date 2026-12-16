<script lang="ts">
	/**
	 * Empty-state illustration from the free unDraw set (no attribution required),
	 * bundled locally under /illustrations.
	 */
	const ART: Record<'plot' | 'coins' | 'friends' | 'payouts', string> = {
		plot: '/illustrations/growing.svg',
		coins: '/illustrations/no-data.svg',
		friends: '/illustrations/friends.svg',
		payouts: '/illustrations/receipt.svg'
	};

	let {
		scene = 'plot',
		size = 56,
		class: className = ''
	}: {
		scene?: 'plot' | 'coins' | 'friends' | 'payouts';
		size?: number;
		class?: string;
	} = $props();
</script>

<img
	src={ART[scene]}
	width={size * 2}
	height={size}
	alt=""
	class="shrink-0 object-contain {className}"
	loading="lazy"
	decoding="async"
/>
