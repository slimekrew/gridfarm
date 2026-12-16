<script lang="ts">
	/**
	 * Fixed toast stack. Each toast carries a bottom progress bar that drains
	 * from the right end to the left start; when it reaches the start the toast
	 * is removed (CSS animation + a matching timer as the fallback).
	 */
	import Icon from '#lib/components/Icon.svelte';
	import { toastState, dismissToast, type ToastKind } from '#lib/toast.svelte';

	const tone: Record<ToastKind, { box: string; icon: string; bar: string; glyph: 'check' | 'alert' | 'clock' | 'sparkles' }> = {
		success: {
			box: 'border-forest-200 bg-white',
			icon: 'bg-forest-100 text-forest-600',
			bar: 'bg-forest-500',
			glyph: 'check'
		},
		error: {
			box: 'border-coral-300 bg-white',
			icon: 'bg-coral-100 text-coral-600',
			bar: 'bg-coral-500',
			glyph: 'alert'
		},
		warning: {
			box: 'border-honey-300 bg-white',
			icon: 'bg-honey-100 text-honey-600',
			bar: 'bg-honey-400',
			glyph: 'clock'
		},
		info: {
			box: 'border-line-strong bg-white',
			icon: 'bg-tray text-forest-600',
			bar: 'bg-forest-500',
			glyph: 'sparkles'
		}
	};
</script>

<div
	class="pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem_+_env(safe-area-inset-bottom))] z-[60] flex flex-col gap-2 sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-5 sm:w-[22rem]"
>
	{#each toastState.items as item (item.id)}
		{@const t = tone[item.kind]}
		<div
			class="toast-in pointer-events-auto relative w-full overflow-hidden rounded-xl border {t.box} p-3 pr-9 shadow-[0_18px_36px_-18px_rgba(4,38,28,0.45)]"
			role={item.kind === 'error' ? 'alert' : 'status'}
		>
			<div class="flex items-start gap-2.5">
				<span class="grid h-7 w-7 shrink-0 place-items-center rounded-lg {t.icon}">
					<Icon name={t.glyph} size={14} stroke={2.1} />
				</span>
				<p class="pt-1 text-sm font-medium leading-snug text-ink-800">{item.message}</p>
			</div>
			<button
				type="button"
				onclick={() => dismissToast(item.id)}
				aria-label="Dismiss notification"
				class="pressable absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-ink-400 hover:bg-tray hover:text-ink-900"
			>
				<Icon name="x" size={13} />
			</button>
			<span
				class="toast-bar absolute inset-x-0 bottom-0 h-1 {t.bar}"
				style="animation-duration: {item.duration}ms"
				aria-hidden="true"
				onanimationend={(event) => {
					if (event.animationName === 'toast-drain') dismissToast(item.id);
				}}
			></span>
		</div>
	{/each}
</div>
