<script lang="ts">
	/**
	 * Hero illustration. Pure vector, one viewBox, no raster assets and no
	 * animation that touches layout — the only motion is transform/opacity.
	 */
	let { class: className = '' }: { class?: string } = $props();
</script>

<svg
	class={className}
	viewBox="0 0 420 340"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-hidden="true"
	focusable="false"
>
	<defs>
		<linearGradient id="ev-soil" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#22c785" stop-opacity="0.22" />
			<stop offset="100%" stop-color="#22c785" stop-opacity="0.02" />
		</linearGradient>
		<linearGradient id="ev-line" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0%" stop-color="#16a06a" />
			<stop offset="100%" stop-color="#3ddc97" />
		</linearGradient>
		<linearGradient id="ev-coin" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0%" stop-color="#3ddc97" />
			<stop offset="100%" stop-color="#16a06a" />
		</linearGradient>
	</defs>

	<!-- Field rows -->
	<g stroke="#1a2432" stroke-width="1" stroke-linecap="round" opacity="0.9">
		<path d="M24 292h372" />
		<path d="M40 264h340" stroke-dasharray="4 8" opacity="0.7" />
		<path d="M58 236h304" stroke-dasharray="4 8" opacity="0.45" />
	</g>

	<!-- Soil glow -->
	<path d="M24 292h372v34a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8v-34Z" fill="url(#ev-soil)" />

	<!-- Growth curve -->
	<path
		class="dash-draw"
		d="M40 268c42-4 62-32 100-40s62 10 96-18 66-56 140-62"
		stroke="url(#ev-line)"
		stroke-width="2.5"
		stroke-linecap="round"
	/>

	<!-- Plot tiles -->
	<g>
		{#each [0, 1, 2, 3] as row}
			{#each [0, 1, 2, 3] as col}
				{@const x = 46 + col * 84}
				{@const y = 92 + row * 46}
				{@const live = (row + col) % 3 !== 2}
				<rect
					x={x}
					y={y}
					width="66"
					height="32"
					rx="8"
					fill={live ? 'rgba(34,199,133,0.10)' : 'rgba(17,24,35,0.9)'}
					stroke={live ? 'rgba(34,199,133,0.35)' : '#1a2432'}
					stroke-width="1"
				/>
				{#if live}
					<path
						d={`M${x + 26} ${y + 22}c0-6 5-10 7-11 2 1 5 5 5 9a6 6 0 0 1-12 2Z`}
						stroke="#3ddc97"
						stroke-width="1.4"
						fill="none"
					/>
					<path d={`M${x + 33} ${y + 11}v-6`} stroke="#3ddc97" stroke-width="1.4" stroke-linecap="round" />
				{:else}
					<path d={`M${x + 33} ${y + 16}v0`} stroke="#243142" stroke-width="1.6" stroke-linecap="round" />
					<path d={`M${x + 29} ${y + 16}h8`} stroke="#243142" stroke-width="1.6" stroke-linecap="round" />
				{/if}
			{/each}
		{/each}
	</g>

	<!-- Coin stack -->
	<g class="float">
		<ellipse cx="352" cy="120" rx="22" ry="8" fill="url(#ev-coin)" opacity="0.9" />
		<ellipse cx="352" cy="108" rx="22" ry="8" fill="url(#ev-coin)" opacity="0.75" />
		<ellipse cx="352" cy="96" rx="22" ry="8" fill="url(#ev-coin)" opacity="0.55" />
		<path d="M352 88v-16" stroke="#3ddc97" stroke-width="1.4" stroke-linecap="round" opacity="0.6" />
	</g>

	<!-- Accent ring -->
	<circle cx="86" cy="72" r="26" stroke="rgba(61,220,151,0.25)" stroke-width="1" stroke-dasharray="3 6" />
	<circle cx="86" cy="72" r="7" fill="rgba(61,220,151,0.16)" stroke="#3ddc97" stroke-width="1.2" />
</svg>
