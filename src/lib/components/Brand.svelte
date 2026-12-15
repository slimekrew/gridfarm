<script lang="ts">
	/**
	 * EarnValley lockup. The mark is a sprout on a mint tile; the wordmark is
	 * set in the display face with the trailing "Valley" in mint so the brand
	 * reads at a glance in both the app chrome and the marketing header.
	 */
	import Icon from '#lib/components/Icon.svelte';

	let {
		href = '/',
		size = 'md',
		showText = true
	}: { href?: string; size?: 'sm' | 'md' | 'lg'; showText?: boolean } = $props();

	const tile = $derived(
		{
			sm: 'h-8 w-8 rounded-[10px]',
			md: 'h-9 w-9 rounded-xl',
			lg: 'h-11 w-11 rounded-2xl'
		}[size]
	);

	const glyph = $derived({ sm: 16, md: 19, lg: 23 }[size]);
	const text = $derived({ sm: 'text-[15px]', md: 'text-lg', lg: 'text-2xl' }[size]);
</script>

<a {href} class="group inline-flex items-center gap-2.5">
	<span
		class="grid {tile} place-items-center bg-gradient-to-br from-mint-400 to-mint-600 text-ink-950 shadow-[0_4px_18px_-6px] shadow-mint-500/60"
	>
		<Icon name="sprout" size={glyph} stroke={2.1} />
	</span>
	{#if showText}
		<span class="wordmark {text} leading-none">
			Earn<span class="text-mint-400">Valley</span>
		</span>
	{/if}
</a>
