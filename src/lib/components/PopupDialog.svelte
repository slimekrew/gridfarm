<script module lang="ts">
	// Page-load guard lives on window, not just module scope: SPA navigation to
	// and from /dashboard must never re-open it; a real document load resets it.
	const SHOWN_KEY = '__earnvalleyPopupShown';
</script>

<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import PopupCrops from '#lib/components/PopupCrops.svelte';
	import type { PopupSettings } from '#lib/popup';

	let { popup }: { popup: PopupSettings } = $props();

	let open = $state(false);
	let closeButton = $state<HTMLButtonElement | undefined>(undefined);
	let decided = false;

	$effect(() => {
		if (decided) return;
		decided = true;
		if (!popup.enabled || (window as unknown as Record<string, boolean>)[SHOWN_KEY]) return;
		(window as unknown as Record<string, boolean>)[SHOWN_KEY] = true;
		open = true;
	});

	$effect(() => {
		if (open) closeButton?.focus();
	});

	function close() {
		open = false;
	}

	function onKeydown(event: KeyboardEvent) {
		if (open && event.key === 'Escape') close();
	}

	/** Mount the overlay on <body>: ancestor transforms from page entrance animations
	    otherwise become the containing block and clip `fixed inset-0` to the page. */
	function portal(node: HTMLElement) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div
		use:portal
		class="fixed inset-0 z-[70] flex items-center justify-center bg-forest-950/60 p-4 backdrop-blur-sm"
		role="presentation"
	>
		<div
			role="dialog"
			aria-modal="true"
			aria-labelledby="dashboard-popup-title"
			aria-describedby="dashboard-popup-body"
			class="enter-pop relative w-full max-w-md overflow-hidden rounded-[24px] border border-line bg-card shadow-[0_30px_70px_-24px_rgba(4,38,28,0.7)]"
		>
			<button
				bind:this={closeButton}
				type="button"
				onclick={close}
				aria-label="Close dialog"
				class="pressable absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-line bg-card/90 text-ink-500 hover:bg-tray hover:text-ink-900"
			>
				<Icon name="x" size={15} />
			</button>

			<div class="relative overflow-hidden bg-gradient-to-br from-forest-100 via-lime-200/60 to-honey-100 px-5 pb-5 pt-7">
				<div class="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/40"></div>
				<div class="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-white/30"></div>
				<div class="relative mx-auto flex h-28 w-full max-w-[19rem] items-center justify-center rounded-2xl border border-white/70 bg-white/80 shadow-[0_16px_30px_-22px_rgba(4,38,28,0.55)]">
					<PopupCrops />
				</div>
			</div>

			<div class="p-5 sm:p-6">
				<h2 id="dashboard-popup-title" class="text-2xl leading-tight">{@html popup.title}</h2>
				<div id="dashboard-popup-body" class="mt-2 text-sm leading-relaxed text-ink-600">
					{@html popup.body}
				</div>

				<div class="mt-5 flex flex-wrap items-center gap-2">
					<a
						href={popup.ctaHref}
						onclick={close}
						class="pressable inline-flex items-center gap-1.5 rounded-full bg-forest-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-600"
					>
						{popup.ctaLabel}
						<Icon name="arrow-right" size={15} class="text-lime-400" />
					</a>
					<button
						type="button"
						onclick={close}
						class="pressable rounded-full px-3.5 py-2.5 text-sm font-semibold text-ink-500 hover:bg-tray hover:text-ink-900"
					>
						Maybe later
					</button>
				</div>
			</div>
		</div>
	</div>
{/if}
