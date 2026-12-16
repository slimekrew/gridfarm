<script lang="ts">
	/**
	 * Four growth stages as free-to-use Twemoji crop illustrations
	 * (CC-BY 4.0, https://github.com/twitter/twemoji):
	 *   1 seedling · 2 potted plant · 3 sheaf of rice · 4 basket.
	 */
	let { stage, size = 40, class: className = '' }: { stage: 1 | 2 | 3 | 4; size?: number; class?: string } =
		$props();

	const src = $derived(`/illustrations/crops/t${stage}.svg`);
</script>

<img
	{src}
	width={size}
	height={size}
	alt=""
	class="shrink-0 object-contain {className}"
	loading="lazy"
	decoding="async"
/>
