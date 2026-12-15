<script lang="ts">
	import type { ActionData } from './$types';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Log in — EarnValley</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<div class="enter mb-8">
		<Brand size="md" />
	</div>

	<h1 class="enter text-3xl" style="--d:50ms">Welcome back</h1>
	<p class="enter-fade mt-1 text-sm text-slate-400">Pick up where your farms left off.</p>

	{#if form?.error}
		<div
			class="enter-pop mt-5 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
		>
			<Icon name="alert" size={15} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}

	<form method="POST" class="mt-6 space-y-4">
		<label class="block">
			<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-300">
				<Icon name="user" size={14} class="text-slate-500" />
				Email
			</span>
			<input
				name="email"
				type="email"
				required
				autocomplete="email"
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none transition focus:border-mint-500"
			/>
		</label>
		<label class="block">
			<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-300">
				<Icon name="lock" size={14} class="text-slate-500" />
				Password
			</span>
			<input
				name="password"
				type="password"
				required
				autocomplete="current-password"
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none transition focus:border-mint-500"
			/>
		</label>
		<button
			type="submit"
			class="pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 hover:bg-mint-400"
		>
			<Icon name="arrow-right" size={17} />
			Log in
		</button>
	</form>

	<p class="mt-6 text-center text-sm text-slate-400">
		No account? <a href="/register" class="font-semibold text-mint-400 hover:underline">Create one</a>
	</p>
</div>
