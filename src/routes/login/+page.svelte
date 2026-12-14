<script lang="ts">
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Log in — GridFarm</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<a href="/" class="mb-8 flex items-center gap-2.5">
		<div class="grid h-9 w-9 place-items-center rounded-xl bg-mint-500 font-black text-ink-950">G</div>
		<span class="text-lg font-bold tracking-tight">GridFarm</span>
	</a>

	<h1 class="text-2xl font-bold tracking-tight">Welcome back</h1>

	{#if form?.error}
		<div class="mt-5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
			{form.error}
		</div>
	{/if}

	<form method="POST" class="mt-6 space-y-4">
		<label class="block">
			<span class="mb-1.5 block text-sm font-medium text-slate-300">Email</span>
			<input
				name="email"
				type="email"
				required
				autocomplete="email"
				value={form?.email ?? ''}
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none focus:border-mint-500"
			/>
		</label>
		<label class="block">
			<span class="mb-1.5 block text-sm font-medium text-slate-300">Password</span>
			<input
				name="password"
				type="password"
				required
				autocomplete="current-password"
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none focus:border-mint-500"
			/>
		</label>
		<button type="submit" class="w-full rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 hover:bg-mint-400">
			Log in
		</button>
	</form>

	<p class="mt-6 text-center text-sm text-slate-400">
		No account? <a href="/register" class="font-semibold text-mint-400 hover:underline">Create one</a>
	</p>
</div>
