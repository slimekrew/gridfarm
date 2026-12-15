<script lang="ts">
	/**
	 * Compact empty-state art. One file, four scenes, all flat vector and all
	 * sized to sit beside a single line of copy instead of in a 200px hole.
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
		<!-- bare soil, one dry seed hole, a watering can waiting -->
		<path d="M8 44h40" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5" stroke-linecap="round" />
		<ellipse cx="26" cy="46" rx="18" ry="4" fill="currentColor" fill-opacity="0.06" />
		<circle cx="20" cy="43" r="2.4" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.4" />
		<circle cx="32" cy="44" r="2.4" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.4" />
		<path
			d="M42 34h11v12H42V34Z"
			fill="currentColor"
			fill-opacity="0.1"
			stroke="currentColor"
			stroke-opacity="0.45"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path d="M42 37l-6-5" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.4" stroke-linecap="round" />
		<path d="M47 34V29h5" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round" />
	{:else if scene === 'coins'}
		<!-- a pouch with the drawstring open and nothing in it -->
		<path
			d="M22 26c0-4 4-7 10-7s10 3 10 7l6 16c2 5-2 9-7 9H23c-5 0-9-4-7-9l6-16Z"
			fill="currentColor"
			fill-opacity="0.08"
			stroke="currentColor"
			stroke-opacity="0.45"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path d="M22 26c4 3 16 3 20 0" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5" stroke-linecap="round" />
		<circle cx="32" cy="40" r="4" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.4" />
		<path d="M32 38v4" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round" />
	{:else if scene === 'friends'}
		<!-- two outlines, one filled: a seat that is still open -->
		<circle cx="24" cy="26" r="6" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.5" />
		<path d="M14 44c0-6 4.5-10 10-10s10 4 10 10" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.5" stroke-linecap="round" />
		<circle cx="43" cy="28" r="5" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.5" stroke-dasharray="3 4" />
		<path d="M36 44c0-5 3-8.5 7-8.5S50 39 50 44" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.5" stroke-dasharray="3 4" stroke-linecap="round" />
	{:else}
		<!-- an empty tray: nothing sent yet -->
		<path
			d="M14 32h36l-4 14H18l-4-14Z"
			fill="currentColor"
			fill-opacity="0.08"
			stroke="currentColor"
			stroke-opacity="0.45"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path d="M24 26l4-6h8l4 6" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5" stroke-linecap="round" />
		<path d="M14 32c6-2 30-2 36 0" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.3" />
	{/if}
</svg>
