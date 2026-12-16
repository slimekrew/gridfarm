<script lang="ts">
	/**
	 * EarnValley lockup. The mark is a lime sprout over a pale valley fold on a
	 * deep emerald tile; the wordmark is set in the display face with "Valley"
	 * in emerald. Reads on both the light canvas and dark surfaces.
	 */
	let {
		href = '/',
		size = 'md',
		showText = true,
		tone = 'dark'
	}: {
		href?: string;
		size?: 'sm' | 'md' | 'lg';
		showText?: boolean;
		tone?: 'dark' | 'light';
	} = $props();

	const tile = $derived(
		{
			sm: 'h-8 w-8 rounded-[10px]',
			md: 'h-10 w-10 rounded-[14px]',
			lg: 'h-12 w-12 rounded-2xl'
		}[size]
	);

	const glyph = $derived({ sm: 22, md: 28, lg: 34 }[size]);
	const text = $derived({ sm: 'text-[15px]', md: 'text-xl', lg: 'text-2xl' }[size]);
	const valleyTone = $derived(tone === 'light' ? 'text-lime-400' : 'text-forest-600');
</script>

<a {href} class="group inline-flex items-center gap-2.5">
	<span
		class="grid {tile} place-items-center bg-gradient-to-br from-forest-600 to-forest-900 shadow-[0_8px_18px_-8px_rgba(4,38,28,0.55)]"
	>
		<svg width={glyph} height={glyph} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
			<path d="M2 24.5c5-3.2 9.5-3.2 14 0s9 3.2 14 0V31H2v-6.5Z" fill="#dcf3e7" fill-opacity="0.92" />
			<path d="M16 24V10.5" stroke="#c4ef4f" stroke-width="2.8" stroke-linecap="round" />
			<path d="M16 15.5c0-5.2-4.1-8.3-9.4-8.3 0 5.2 4.1 8.3 9.4 8.3Z" fill="#c4ef4f" />
			<path d="M16 19.5c0-4.2 3.4-7 8.4-7 0 4.2-3.4 7-8.4 7Z" fill="#e2f895" />
			<circle cx="24.4" cy="9" r="2.4" fill="#ffffff" fill-opacity="0.9" />
		</svg>
	</span>
	{#if showText}
		<span class="wordmark {text} leading-none {tone === 'light' ? 'text-white' : 'text-ink-950'}">
			Earn<span class={valleyTone}>Valley</span>
		</span>
	{/if}
</a>
