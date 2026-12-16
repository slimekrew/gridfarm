<script lang="ts">
	/**
	 * Four growth stages as flat, filled badges: seed, sprout, leafy, harvest.
	 * Each tier carries a stage so the ladder reads as growth, not four copies
	 * of the same glyph. Fixed palette; sizes from 16 to 32.
	 */
	let { stage, size = 40, class: className = '' }: { stage: 1 | 2 | 3 | 4; size?: number; class?: string } =
		$props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 48 48"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	class={className}
	aria-hidden="true"
	focusable="false"
>
	{#if stage === 1}
		<!-- seed: soil mound, a pip with a crack -->
		<path d="M7 38c4-7 12-10 17-10s13 3 17 10H7Z" fill="#0b6b4a" />
		<ellipse cx="24" cy="29" rx="6" ry="7.5" fill="#eebd54" />
		<path d="M21 28c2 2 4 3 7 3" stroke="#a8751a" stroke-width="1.8" stroke-linecap="round" />
		<path d="M24 21v-4" stroke="#86b22a" stroke-width="2.4" stroke-linecap="round" />
	{:else if stage === 2}
		<!-- sprout: short stem, two lime leaves -->
		<path d="M7 39h34" stroke="#0b6b4a" stroke-width="3" stroke-linecap="round" />
		<path d="M24 39V22" stroke="#0b6b4a" stroke-width="3.2" stroke-linecap="round" />
		<path d="M24 28c-7 0-11-4-11-10 7 0 11 4 11 10Z" fill="#c4ef4f" stroke="#86b22a" stroke-width="1.4" stroke-linejoin="round" />
		<path d="M24 33c6 0 10-3.5 10-9-6 0-10 3.5-10 9Z" fill="#a9d93a" stroke="#86b22a" stroke-width="1.4" stroke-linejoin="round" />
	{:else if stage === 3}
		<!-- leafy: full plant with a pod -->
		<path d="M7 39h34" stroke="#0b6b4a" stroke-width="3" stroke-linecap="round" />
		<path d="M24 39V15" stroke="#0b6b4a" stroke-width="3.2" stroke-linecap="round" />
		<path d="M24 25c-8 0-12-4-12-11 7.5 0 12 4 12 11Z" fill="#10855c" />
		<path d="M24 31c8 0 12-4 12-11-7.5 0-12 4-12 11Z" fill="#c4ef4f" />
		<ellipse cx="24" cy="13" rx="3.6" ry="5.2" fill="#eebd54" />
	{:else}
		<!-- harvest: plant beside a basket of yield -->
		<path d="M7 39h34" stroke="#0b6b4a" stroke-width="3" stroke-linecap="round" />
		<path d="M19 39V21" stroke="#0b6b4a" stroke-width="3" stroke-linecap="round" />
		<path d="M19 28c-6 0-9-3-9-8 6 0 9 3 9 8Z" fill="#10855c" />
		<path d="M19 23c6 0 9-3 9-8-6 0-9 3-9 8Z" fill="#c4ef4f" />
		<circle cx="19" cy="17" r="3.4" fill="#eebd54" />
		<path d="M29 29h14l-2.5 9a3 3 0 0 1-3 2h-3a3 3 0 0 1-3-2L29 29Z" fill="#eebd54" stroke="#a8751a" stroke-width="1.4" stroke-linejoin="round" />
		<path d="M31 29c0-4 2.5-6 5.5-6S42 25 42 29" stroke="#a8751a" stroke-width="1.6" stroke-linecap="round" />
		<circle cx="34" cy="32" r="1.6" fill="#fde4e2" />
		<circle cx="39" cy="33.5" r="1.6" fill="#c4ef4f" />
	{/if}
</svg>
