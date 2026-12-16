<script lang="ts">
	/**
	 * Compact empty-state art. Four flat two-tone scenes that sit beside a
	 * single line of copy on a white card.
	 */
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

<svg
	width={size}
	height={size}
	viewBox="0 0 64 64"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	class={className}
	aria-hidden="true"
	focusable="false"
>
	{#if scene === 'plot'}
		<!-- bare plot: soil mound and a waiting watering can -->
		<rect x="4" y="8" width="56" height="48" rx="16" fill="#f2f9f5" />
		<path d="M10 44c6-6 12-8 20-8s14 2 20 8H10Z" fill="#a6dfc2" />
		<circle cx="22" cy="42" r="2.6" fill="#86b22a" />
		<circle cx="32" cy="43" r="2.6" fill="#c4ef4f" />
		<path d="M38 30h12v14H38V30Z" fill="#10855c" rx="2" />
		<path d="M38 33l-6-4" stroke="#10855c" stroke-width="2.4" stroke-linecap="round" />
		<path d="M44 30v-4h5" stroke="#10855c" stroke-width="2.4" stroke-linecap="round" />
	{:else if scene === 'coins'}
		<!-- empty pouch, drawstring open -->
		<rect x="4" y="8" width="56" height="48" rx="16" fill="#fdf3da" />
		<path d="M20 28c0-4 5-7 12-7s12 3 12 7l4 12c1.5 5-2 9-7 9H23c-5 0-8.5-4-7-9l4-12Z" fill="#f6d58b" />
		<path d="M20 28c5 3 19 3 24 0" stroke="#d99c2b" stroke-width="2" stroke-linecap="round" />
		<circle cx="32" cy="40" r="4.5" fill="none" stroke="#a8751a" stroke-width="2.2" />
		<path d="M32 38v4" stroke="#a8751a" stroke-width="2.2" stroke-linecap="round" />
	{:else if scene === 'friends'}
		<!-- one filled seat, one dashed seat still open -->
		<rect x="4" y="8" width="56" height="48" rx="16" fill="#f2f9f5" />
		<circle cx="24" cy="26" r="6.5" fill="#10855c" />
		<path d="M13 45c0-6.5 5-11 11-11s11 4.5 11 11H13Z" fill="#10855c" />
		<circle cx="43" cy="28" r="6" fill="none" stroke="#86b22a" stroke-width="2.4" stroke-dasharray="4 4" />
		<path d="M34 45c0-5.5 4-9.5 9-9.5s9 4 9 9.5" fill="none" stroke="#86b22a" stroke-width="2.4" stroke-dasharray="4 4" stroke-linecap="round" />
	{:else}
		<!-- empty tray, nothing sent yet -->
		<rect x="4" y="8" width="56" height="48" rx="16" fill="#f2f9f5" />
		<path d="M14 32h36l-4 14H18l-4-14Z" fill="#a6dfc2" />
		<path d="M24 30l4-8h8l4 8" fill="none" stroke="#10855c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
		<path d="M14 32c6-2 30-2 36 0" stroke="#5fc296" stroke-width="2" stroke-linecap="round" />
	{/if}
</svg>
