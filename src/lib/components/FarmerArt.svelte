<script lang="ts">
	/**
	 * Field illustration — a farmer at work, drawn as one flat vector scene.
	 * Everything is transform/opacity motion only, so it costs nothing per frame.
	 * `mood` swaps the accent: `earned` is the green field, `credit` is the gold one.
	 */
	let {
		class: className = '',
		mood = 'earned'
	}: { class?: string; mood?: 'earned' | 'credit' } = $props();

	const accent = $derived(mood === 'credit' ? '#e8b352' : '#4ade9a');
	const accentDeep = $derived(mood === 'credit' ? '#cf9838' : '#17945f');
</script>

<svg
	class={className}
	viewBox="0 0 440 260"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	role="img"
	aria-labelledby="farmer-art-title"
>
	<title id="farmer-art-title">A farmer working rows of crops under a low sun</title>

	<defs>
		<linearGradient id="fa-sun" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color={accent} stop-opacity="0.55" />
			<stop offset="100%" stop-color={accent} stop-opacity="0.04" />
		</linearGradient>
		<linearGradient id="fa-soil" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color={accent} stop-opacity="0.18" />
			<stop offset="100%" stop-color={accent} stop-opacity="0" />
		</linearGradient>
		<linearGradient id="fa-hill" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color={accentDeep} stop-opacity="0.24" />
			<stop offset="100%" stop-color={accentDeep} stop-opacity="0.04" />
		</linearGradient>
	</defs>

	<!-- Sun disc, low on the horizon -->
	<circle class="float" cx="352" cy="66" r="34" fill="url(#fa-sun)" />
	<circle cx="352" cy="66" r="34" stroke={accent} stroke-opacity="0.35" stroke-width="1" />
	<g stroke={accent} stroke-opacity="0.28" stroke-width="1" stroke-linecap="round">
		<path d="M352 18v-8" />
		<path d="M352 122v8" />
		<path d="M304 66h-8" />
		<path d="M400 66h8" />
		<path d="M318 32l-6-6" />
		<path d="M386 32l6-6" />
		<path d="M318 100l-6 6" />
		<path d="M386 100l6 6" />
	</g>

	<!-- Distant hill -->
	<path d="M0 150c58-26 104-34 158-18 46 14 84 20 128 6 36-11 84-16 154 4v60H0v-52Z" fill="url(#fa-hill)" />

	<!-- Barn, far left -->
	<g stroke={accentDeep} stroke-opacity="0.4" stroke-width="1.4" stroke-linejoin="round">
		<path d="M44 138h58v-34l-29-20-29 20v34Z" fill={accentDeep} fill-opacity="0.09" />
		<path d="M62 138v-20h22v20" />
		<path d="M73 104v14" stroke={accent} stroke-opacity="0.5" />
	</g>

	<!-- Field rows, converging toward the horizon -->
	<g stroke="currentColor" stroke-opacity="0.14" stroke-width="1" stroke-linecap="round">
		<path d="M-10 202h460" />
		<path d="M-10 224h460" />
		<path d="M-10 248h460" />
	</g>
	<g stroke="currentColor" stroke-opacity="0.09" stroke-width="1" stroke-linecap="round" stroke-dasharray="5 12">
		<path d="M-10 178h460" />
		<path d="M-10 158h460" />
	</g>

	<!-- Sprouts along the near row -->
	<g stroke={accent} stroke-width="1.8" stroke-linecap="round" fill="none">
		{#each [[96, 224], [196, 224], [296, 224], [396, 224]] as [x, y]}
			<path d={'M' + x + ' ' + y + 'v-11'} stroke-opacity="0.75" />
			<path d={'M' + x + ' ' + (y - 7) + 'c-6-2-9-6-9-11'} stroke-opacity="0.55" />
			<path d={'M' + x + ' ' + (y - 7) + 'c6-2 9-6 9-11'} stroke-opacity="0.55" />
		{/each}
	</g>

	<!-- Soil bed under the farmer -->
	<ellipse cx="222" cy="250" rx="112" ry="12" fill="url(#fa-soil)" />

	<!-- The farmer -->
	<g stroke-linejoin="round" stroke-linecap="round">
		<!-- legs -->
		<path d="M206 214v34" stroke={accentDeep} stroke-width="7" stroke-opacity="0.85" />
		<path d="M226 214v34" stroke={accentDeep} stroke-width="7" stroke-opacity="0.85" />
		<!-- boots -->
		<path d="M200 248h13" stroke={accentDeep} stroke-width="6" />
		<path d="M220 248h13" stroke={accentDeep} stroke-width="6" />

		<!-- overalls -->
		<path
			d="M198 168h36v30l-4 18h-28l-4-18v-30Z"
			fill={accentDeep}
			fill-opacity="0.2"
			stroke={accentDeep}
			stroke-width="1.6"
		/>
		<path d="M198 168l-9 6M234 168l9 6" stroke={accentDeep} stroke-width="2" stroke-opacity="0.7" />

		<!-- shirt -->
		<path
			d="M192 138h48v34c0 5-4 8-9 8h-30c-5 0-9-3-9-8v-34Z"
			fill={accent}
			fill-opacity="0.16"
			stroke={accent}
			stroke-width="1.6"
		/>

		<!-- arms -->
		<path d="M192 146l-16 22" stroke={accent} stroke-width="5" stroke-opacity="0.9" />
		<path d="M240 146l16 20" stroke={accent} stroke-width="5" stroke-opacity="0.9" />
		<circle cx="176" cy="170" r="4" fill={accent} fill-opacity="0.9" />
		<circle cx="257" cy="168" r="4" fill={accent} fill-opacity="0.9" />

		<!-- head -->
		<circle cx="216" cy="122" r="15" fill={accent} fill-opacity="0.2" stroke={accent} stroke-width="1.6" />

		<!-- straw hat: brim + crown -->
		<path d="M190 116c8-4 44-4 52 0" stroke={accent} stroke-width="2.4" />
		<ellipse cx="216" cy="116" rx="31" ry="5" fill={accent} fill-opacity="0.22" stroke={accent} stroke-width="1.6" />
		<path
			d="M202 112c0-11 5-18 14-18s14 7 14 18"
			fill={accent}
			fill-opacity="0.26"
			stroke={accent}
			stroke-width="1.7"
		/>
		<path d="M202 108h28" stroke={accent} stroke-width="1.4" stroke-opacity="0.7" />

		<!-- hoe: shaft, then blade buried in the soil -->
		<path d="M176 170L258 246" stroke="currentColor" stroke-opacity="0.5" stroke-width="3" />
		<path
			d="M252 240l14 10-4 8-14-10 4-8Z"
			fill={accent}
			fill-opacity="0.34"
			stroke={accent}
			stroke-width="1.4"
		/>
	</g>

	<!-- Loose motes: dust in the low light -->
	<g fill={accent} fill-opacity="0.3">
		<circle cx="120" cy="110" r="1.4" />
		<circle cx="152" cy="86" r="1" />
		<circle cx="288" cy="96" r="1.2" />
		<circle cx="316" cy="140" r="1" />
		<circle cx="74" cy="168" r="1.1" />
	</g>
</svg>
