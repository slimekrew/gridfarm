<script lang="ts">
	import type { ActionData, PageData } from './$types';
	import { enhance } from '$app/forms';
	import { toast } from '#lib/toast.svelte';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import TurnstileWidget from '#lib/components/TurnstileWidget.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let turnstile = $state<{ reset: () => void }>();

	$effect(() => {
		if (form?.error) toast('error', form.error);
	});
</script>

<svelte:head>
	<title>Log in — EarnValley</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<div class="enter mb-6">
		<Brand size="md" />
	</div>

	<div class="enter panel p-6 sm:p-7" style="--d:50ms">
		<h1 class="text-3xl">Welcome back</h1>
		<p class="enter-fade mt-1 text-sm text-ink-500">Pick up where your farms left off.</p>

		<form
			method="POST"
			class="mt-6 space-y-4"
			use:enhance={() => {
				return async ({ result, update }) => {
					await update();
					if (result.type !== 'redirect') turnstile?.reset();
				};
			}}
		>
			<label class="block">
				<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-700">
					<Icon name="user" size={14} class="text-ink-400" />
					Email
				</span>
				<input
					name="email"
					type="email"
					required
					autocomplete="email"
					spellcheck="false"
					placeholder="you@email.com…"
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				/>
			</label>
			<label class="block">
				<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-700">
					<Icon name="lock" size={14} class="text-ink-400" />
					Password
				</span>
				<input
					name="password"
					type="password"
					required
					autocomplete="current-password"
					placeholder="Your password…"
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				/>
			</label>

			<TurnstileWidget bind:this={turnstile} sitekey={data.siteKey} action="login" class="min-h-[65px]" />

			<button
				type="submit"
				class="pressable inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3.5 text-base font-bold text-white shadow-[0_14px_28px_-16px_rgba(10,168,142,0.8)] hover:brightness-105"
			>
				<Icon name="arrow-right" size={17} />
				Log in
			</button>
		</form>

		<p class="mt-6 text-center text-sm text-ink-500">
			No account? <a href="/register" class="font-semibold text-forest-600 underline-offset-2 hover:underline">Create one</a>
		</p>
	</div>
</div>
