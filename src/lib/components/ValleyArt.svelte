<script lang="ts">
	/**
	 * Landing hero illustration — a flat, layered valley in the app palette:
	 * pale mint sky, gold sun, terraced fields, a coral-roofed barn and a
	 * coin stack on the horizon. Solid fills, one soft gradient, no strokes
	 * thinner than 1.5px. Purely decorative.
	 */
	let { class: className = '' }: { class?: string } = $props();
</script>

<svg
	class={className}
	viewBox="0 0 440 360"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-hidden="true"
	focusable="false"
>
	<defs>
		<linearGradient id="va-sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#dff4ea" />
			<stop offset="100%" stop-color="#b9e6d2" />
		</linearGradient>
		<linearGradient id="va-hill" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#10855c" />
			<stop offset="100%" stop-color="#08533a" />
		</linearGradient>
		<linearGradient id="va-lime" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#c4ef4f" />
			<stop offset="100%" stop-color="#86b22a" />
		</linearGradient>
	</defs>

	<!-- Scene card -->
	<rect x="10" y="10" width="420" height="340" rx="34" fill="url(#va-sky)" />

	<!-- Sun -->
	<circle cx="340" cy="96" r="42" fill="#f6d58b" />
	<circle cx="340" cy="96" r="42" fill="none" stroke="#eebd54" stroke-width="1.5" stroke-opacity="0.5" />
	<circle cx="340" cy="96" r="58" fill="none" stroke="#eebd54" stroke-width="1.5" stroke-opacity="0.25" stroke-dasharray="3 8" />

	<!-- Clouds -->
	<rect x="52" y="66" width="86" height="22" rx="11" fill="#ffffff" fill-opacity="0.85" />
	<rect x="82" y="48" width="60" height="22" rx="11" fill="#ffffff" fill-opacity="0.85" />
	<rect x="248" y="140" width="58" height="16" rx="8" fill="#ffffff" fill-opacity="0.6" />

	<!-- Far hills -->
	<path d="M10 214c56-40 108-52 170-30 44 16 84 18 128 2 42-15 84-12 122 6v158H10V214Z" fill="#a6dfc2" />
	<path d="M10 246c62-34 116-42 178-22 44 14 92 14 136-2 36-13 74-10 106 2v116H10V246Z" fill="#5fc296" />

	<!-- Barn + silo on the ridge -->
	<g>
		<rect x="322" y="176" width="22" height="46" rx="3" fill="#f6d58b" />
		<path d="M320 178c0-10 5-16 13-16s13 6 13 16h-26Z" fill="#d99c2b" />
		<rect x="356" y="196" width="46" height="30" rx="3" fill="#fde4e2" />
		<path d="M352 198l27-20 27 20H352Z" fill="#f0605a" />
		<rect x="372" y="208" width="14" height="18" rx="2" fill="#f0605a" fill-opacity="0.85" />
	</g>

	<!-- Main field terrace -->
	<path d="M10 286c74-30 148-36 216-18 70 18 134 16 194-6v78c0 5-4 10-10 10H20c-6 0-10-5-10-10v-54Z" fill="url(#va-hill)" />
	<path d="M10 300c80-26 154-28 222-12 64 14 122 12 178-8v60H10v-40Z" fill="url(#va-lime)" />

	<!-- Field rows -->
	<g stroke="#063827" stroke-opacity="0.22" stroke-width="2" stroke-linecap="round">
		<path d="M40 320h360" />
		<path d="M56 336h328" />
		<path d="M72 306h296" stroke-dasharray="2 12" />
	</g>

	<!-- Sprout rows -->
	<g fill="#063827" fill-opacity="0.75">
		<path d="M92 312c0-12 7-18 15-18-1 11-6 17-15 18Z" />
		<path d="M92 312c0-8-6-12-13-12 1 8 5 12 13 12Z" fill-opacity="0.55" />
		<path d="M168 312c0-12 7-18 15-18-1 11-6 17-15 18Z" />
		<path d="M168 312c0-8-6-12-13-12 1 8 5 12 13 12Z" fill-opacity="0.55" />
		<path d="M244 312c0-12 7-18 15-18-1 11-6 17-15 18Z" />
		<path d="M244 312c0-8-6-12-13-12 1 8 5 12 13 12Z" fill-opacity="0.55" />
		<path d="M320 312c0-12 7-18 15-18-1 11-6 17-15 18Z" />
		<path d="M320 312c0-8-6-12-13-12 1 8 5 12 13 12Z" fill-opacity="0.55" />
	</g>

	<!-- Growth ribbon -->
	<path
		d="M44 268c34-4 54-24 88-34s58 2 92-14 58-42 118-46"
		stroke="#063827"
		stroke-width="3.5"
		stroke-linecap="round"
		stroke-opacity="0.85"
	/>

	<!-- Coin stack, right horizon -->
	<g class="float">
		<ellipse cx="358" cy="270" rx="30" ry="11" fill="#a8751a" />
		<ellipse cx="358" cy="258" rx="30" ry="11" fill="#eebd54" />
		<ellipse cx="358" cy="258" rx="22" ry="7" fill="none" stroke="#f6d58b" stroke-width="1.5" />
		<ellipse cx="358" cy="244" rx="30" ry="11" fill="#d99c2b" />
		<ellipse cx="358" cy="244" rx="22" ry="7" fill="none" stroke="#f6d58b" stroke-width="1.5" />
		<ellipse cx="358" cy="230" rx="30" ry="11" fill="#eebd54" />
		<ellipse cx="358" cy="230" rx="22" ry="7" fill="none" stroke="#fff3cf" stroke-width="1.5" />
		<path d="M358 219v-12" stroke="#f6d58b" stroke-width="3" stroke-linecap="round" />
	</g>

	<!-- Leaf accents -->
	<g>
		<path d="M60 120c0-14 9-22 22-24-1 15-9 23-22 24Z" fill="#2ea374" />
		<path d="M62 124c-8-2-13-8-14-16 9 1 14 7 14 16Z" fill="#5fc296" />
	</g>
</svg>
