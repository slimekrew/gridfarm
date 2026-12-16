<script lang="ts">
	/**
	 * Fixed crop illustration used by the dashboard popup and its admin preview.
	 * The four growth-stage vectors are bundled locally under /illustrations/crops;
	 * this component is the only artwork the popup can render — it is deliberately
	 * not editable from the admin settings.
	 */
	let { class: className = '' }: { class?: string } = $props();
</script>

<div class="flex items-center justify-center gap-1 {className}" aria-hidden="true">
	<img src="/illustrations/crops/t1.svg" alt="" width="46" height="46" class="h-11 w-11 object-contain" />
	<img src="/illustrations/crops/t2.svg" alt="" width="54" height="54" class="h-14 w-14 object-contain" />
	<img src="/illustrations/crops/t3.svg" alt="" width="50" height="50" class="h-12 w-12 object-contain" />
	<img src="/illustrations/crops/t4.svg" alt="" width="54" height="54" class="h-14 w-14 object-contain" />
</div>
