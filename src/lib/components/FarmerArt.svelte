<script lang="ts">
	/**
	 * Field illustration — a flat-shaded farmer standing in rows of crops under
	 * a low sun. Bold solid shapes in the app palette; `mood` swaps the shirt
	 * and field accents when it sits on the emerald hero.
	 */
	let {
		class: className = '',
		mood = 'earned'
	}: { class?: string; mood?: 'earned' | 'credit' } = $props();

	const shirt = $derived(mood === 'credit' ? '#eebd54' : '#f0605a');
	const fieldA = $derived(mood === 'credit' ? '#f6d58b' : '#c4ef4f');
	const fieldB = $derived(mood === 'credit' ? '#d99c2b' : '#10855c');
	const titleId = $props.id();
</script>

<svg
	class={className}
	viewBox="0 0 440 260"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	role="img"
	aria-labelledby={titleId}
>
	<title id={titleId}>A farmer working rows of crops under a low sun</title>

	<!-- Sun -->
	<circle class="float" cx="352" cy="62" r="34" fill="#f6d58b" />
	<circle cx="352" cy="62" r="48" fill="none" stroke="#eebd54" stroke-width="1.5" stroke-opacity="0.4" stroke-dasharray="3 8" />

	<!-- Distant hills -->
	<path d="M0 150c58-30 104-38 158-20 46 15 84 20 128 6 36-11 84-16 154 4v66H0v-56Z" fill={fieldB} fill-opacity="0.28" />
	<path d="M0 186c66-28 122-30 186-12 56 16 112 16 172-4 32-10 62-12 82-6v70H0v-48Z" fill={fieldB} fill-opacity="0.5" />

	<!-- Barn, far left -->
	<g>
		<rect x="44" y="126" width="60" height="42" rx="4" fill="#fde4e2" />
		<path d="M40 128l34-26 34 26H40Z" fill={shirt} />
		<rect x="66" y="144" width="16" height="24" rx="2" fill={shirt} fill-opacity="0.9" />
		<rect x="106" y="134" width="16" height="34" rx="2" fill="#f6d58b" />
		<path d="M104 136c0-8 4-12 10-12s10 4 10 12h-20Z" fill="#d99c2b" />
	</g>

	<!-- Field bands -->
	<path d="M0 206c84-16 168-16 252 0s126 18 188 2v52H0v-54Z" fill={fieldA} fill-opacity="0.85" />
	<path d="M0 228c96-12 192-10 288 4 54 8 102 8 152-2v30H0v-32Z" fill={fieldB} />

	<!-- Sprouts along the near row -->
	<g fill="#04261c" fill-opacity="0.55">
		{#each [76, 148, 372, 412] as x}
			<path d={`M${x} 236c0-10 6-15 13-15-1 9-5 14-13 15Z`} />
			<path d={`M${x} 236c0-7-5-10-11-10 1 7 4 10 11 10Z`} fill-opacity="0.7" />
		{/each}
	</g>

	<!-- The farmer -->
	<g>
		<!-- boots -->
		<rect x="196" y="232" width="24" height="12" rx="5" fill="#0f2b22" />
		<rect x="224" y="232" width="24" height="12" rx="5" fill="#0f2b22" />
		<!-- legs / overalls -->
		<path d="M196 196h52l-4 40h-16l-6-26-6 26h-16l-4-40Z" fill="#08533a" />
		<!-- overall bib -->
		<rect x="198" y="160" width="48" height="44" rx="8" fill="#0b6b4a" />
		<rect x="210" y="176" width="24" height="16" rx="4" fill="#dcf3e7" fill-opacity="0.35" />
		<!-- shirt -->
		<path d="M190 136c0-6 5-10 11-10h42c6 0 11 4 11 10v26c0 4-3 8-8 8h-48c-5 0-8-4-8-8v-26Z" fill={shirt} />
		<!-- arms -->
		<path d="M190 146l-18 22" stroke={shirt} stroke-width="12" stroke-linecap="round" />
		<path d="M254 146l18 20" stroke={shirt} stroke-width="12" stroke-linecap="round" />
		<circle cx="170" cy="170" r="8" fill="#b97b4e" />
		<circle cx="274" cy="168" r="8" fill="#b97b4e" />
		<!-- head -->
		<circle cx="222" cy="112" r="18" fill="#b97b4e" />
		<circle cx="216" cy="110" r="2" fill="#0f2b22" />
		<circle cx="230" cy="110" r="2" fill="#0f2b22" />
		<path d="M216 119c4 3 9 3 13 0" stroke="#0f2b22" stroke-width="1.8" stroke-linecap="round" />
		<!-- straw hat -->
		<ellipse cx="222" cy="100" rx="34" ry="8" fill="#eebd54" />
		<path d="M206 98c0-14 7-22 16-22s16 8 16 22h-32Z" fill="#f6d58b" />
		<path d="M206 94h32" stroke="#d99c2b" stroke-width="3" stroke-linecap="round" />
		<!-- hoe -->
		<path d="M170 170L262 240" stroke="#0f2b22" stroke-width="4" stroke-linecap="round" stroke-opacity="0.75" />
		<path d="M254 232l18 12-8 10-16-12 6-10Z" fill="#5fc296" />
	</g>
</svg>
