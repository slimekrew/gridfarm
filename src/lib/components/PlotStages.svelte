<script lang="ts">
	/**
	 * Four plant stages as one flat vector set: seed, sprout, leafy, harvest.
	 * Each tier carries a stage so the ladder reads as growth, not four copies
	 * of the same icon. `toned` follows the tier's own accent.
	 */
	let {
		stage,
		size = 40,
		class: className = '',
		toned = 'currentColor'
	}: {
		stage: 1 | 2 | 3 | 4;
		size?: number;
		class?: string;
		toned?: string;
	} = $props();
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
	<!-- Every stage sits in the same soil line, so they compare cleanly. -->
	<path d="M10 39h28" stroke={toned} stroke-opacity="0.3" stroke-width="1.6" stroke-linecap="round" />

	{#if stage === 1}
		<!-- seed: a pip in the dirt, nothing above ground yet -->
		<ellipse cx="24" cy="33" rx="4.2" ry="5.2" fill={toned} fill-opacity="0.28" stroke={toned} stroke-width="1.5" />
		<path d="M24 27.5v-3" stroke={toned} stroke-width="1.5" stroke-linecap="round" />
		<path d="M16 39c2.5-3 5-4 8-4s5.5 1 8 4" stroke={toned} stroke-opacity="0.25" stroke-width="1.4" />
	{:else if stage === 2}
		<!-- sprout: two leaves, still short -->
		<path d="M24 39V23" stroke={toned} stroke-width="2" stroke-linecap="round" />
		<path
			d="M24 27c-6 0-9-3-9-8 5 0 9 3 9 8Z"
			fill={toned}
			fill-opacity="0.24"
			stroke={toned}
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M24 31c5 0 8-3 8-7-4.5 0-8 2.5-8 7Z"
			fill={toned}
			fill-opacity="0.34"
			stroke={toned}
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
	{:else if stage === 3}
		<!-- leafy: a full plant with a pod -->
		<path d="M24 39V16" stroke={toned} stroke-width="2" stroke-linecap="round" />
		<path
			d="M24 24c-7 0-11-4-11-10 6 0 11 4 11 10Z"
			fill={toned}
			fill-opacity="0.22"
			stroke={toned}
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M24 30c7 0 11-4 11-10-6 0-11 4-11 10Z"
			fill={toned}
			fill-opacity="0.32"
			stroke={toned}
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<ellipse cx="24" cy="15" rx="3" ry="4.5" fill={toned} fill-opacity="0.45" stroke={toned} stroke-width="1.4" />
	{:else}
		<!-- harvest: plant plus a basket of yield -->
		<path d="M22 39V22" stroke={toned} stroke-width="2" stroke-linecap="round" />
		<path
			d="M22 28c-6 0-9-3-9-8 5 0 9 3 9 8Z"
			fill={toned}
			fill-opacity="0.24"
			stroke={toned}
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path
			d="M22 24c5 0 8-2.5 8-7-4.5 0-8 2.5-8 7Z"
			fill={toned}
			fill-opacity="0.34"
			stroke={toned}
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<circle cx="22" cy="18" r="3.4" fill={toned} fill-opacity="0.5" stroke={toned} stroke-width="1.4" />
		<path
			d="M29 32h13l-2 7H31l-2-7Z"
			fill={toned}
			fill-opacity="0.3"
			stroke={toned}
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path d="M31 32c0-3 2-4.5 4.5-4.5S40 29 40 32" stroke={toned} stroke-width="1.4" stroke-linecap="round" />
		<circle cx="27.5" cy="34.5" r="1.4" fill={toned} fill-opacity="0.7" />
		<circle cx="43" cy="34.5" r="1.4" fill={toned} fill-opacity="0.7" />
	{/if}
</svg>
