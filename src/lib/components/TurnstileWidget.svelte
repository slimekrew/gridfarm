<script lang="ts" module>
	declare global {
		interface Window {
			turnstile?: {
				render(
					container: HTMLElement,
					options: { sitekey: string; action?: string; theme?: 'light' | 'dark' | 'auto' }
				): string;
				reset(widgetId?: string): void;
				remove(widgetId?: string): void;
			};
		}
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';

	let {
		sitekey,
		action,
		class: className = ''
	}: { sitekey: string; action: string; class?: string } = $props();

	let container: HTMLDivElement;
	let widgetId: string | undefined;
	const callbackName = `__evTurnstile_${Math.random().toString(36).slice(2)}`;

	export function reset() {
		if (widgetId !== undefined && window.turnstile) window.turnstile.reset(widgetId);
	}

	onMount(() => {
		if (!sitekey) return;

		const render = () => {
			if (!window.turnstile || !container) return;
			widgetId = window.turnstile.render(container, {
				sitekey,
				action,
				theme: 'light'
			});
		};

		if (window.turnstile) {
			render();
		} else {
			const w = window as unknown as Record<string, unknown>;
			w[callbackName] = () => {
				delete w[callbackName];
				render();
			};
			const script = document.createElement('script');
			script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=${callbackName}`;
			script.async = true;
			script.defer = true;
			document.head.appendChild(script);
		}

		return () => {
			const w = window as unknown as Record<string, unknown>;
			delete w[callbackName];
			if (widgetId !== undefined && window.turnstile) window.turnstile.remove(widgetId);
		};
	});
</script>

<div bind:this={container} class={className} data-turnstile-action={action}></div>
