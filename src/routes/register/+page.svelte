<script lang="ts">
	import type { ActionData } from './$types';
	import { money } from '$lib/format';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Create account — GridFarm</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<a href="/" class="mb-8 flex items-center gap-2.5">
		<div class="grid h-9 w-9 place-items-center rounded-xl bg-mint-500 font-black text-ink-950">G</div>
		<span class="text-lg font-bold tracking-tight">GridFarm</span>
	</a>

	<div class="rounded-2xl border border-mint-500/30 bg-mint-500/[0.06] px-4 py-3 text-sm">
		<p class="font-semibold text-mint-400">{money(25)} unlocked at signup</p>
		<p class="mt-0.5 text-slate-400">First of four stages. {money(100)} total in the first week.</p>
	</div>

	<h1 class="mt-6 text-2xl font-bold tracking-tight">Create your account</h1>
	<p class="mt-1 text-sm text-slate-400">One number, one account.</p>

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
				placeholder="you@email.com"
			/>
		</label>

		<label class="block">
			<span class="mb-1.5 block text-sm font-medium text-slate-300">Mobile number</span>
			<input
				name="phone"
				type="tel"
				required
				autocomplete="tel"
				value={form?.phone ?? ''}
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none focus:border-mint-500"
				placeholder="09171234567"
			/>
			<span class="mt-1.5 block text-xs text-slate-500">PH numbers only. Used for payouts.</span>
		</label>

		<label class="block">
			<span class="mb-1.5 block text-sm font-medium text-slate-300">Password</span>
			<input
				name="password"
				type="password"
				required
				minlength="8"
				autocomplete="new-password"
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none focus:border-mint-500"
				placeholder="At least 8 characters"
			/>
		</label>

		<button type="submit" class="w-full rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 hover:bg-mint-400">
			Create account
		</button>
	</form>

	<p class="mt-6 text-center text-sm text-slate-400">
		Already have one? <a href="/login" class="font-semibold text-mint-400 hover:underline">Log in</a>
	</p>
</div>
