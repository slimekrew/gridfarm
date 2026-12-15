<script lang="ts">
	import type { ActionData } from './$types';
	import { money } from '#lib/format';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Create account — EarnValley</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<div class="mb-8">
		<Brand size="md" />
	</div>

	<div class="rounded-2xl border border-mint-500/30 bg-mint-500/[0.06] px-4 py-3 text-sm">
		<p class="flex items-center gap-2 font-semibold text-mint-400">
			<Icon name="gift" size={15} />
			{money(25)} unlocked at signup
		</p>
		<p class="mt-0.5 text-slate-400">
			First of four stages. <span class="num text-slate-300">{money(100)}</span> total in the first week.
		</p>
	</div>

	<h1 class="mt-6 text-3xl">Create your account</h1>
	<p class="mt-1 text-sm text-slate-400">One number, one account.</p>

	{#if form?.error}
		<div
			class="mt-5 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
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
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none focus:border-mint-500"
				placeholder="you@email.com"
			/>
		</label>

		<label class="block">
			<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-300">
				<Icon name="phone" size={14} class="text-slate-500" />
				Mobile number
			</span>
			<input
				name="phone"
				type="tel"
				required
				autocomplete="tel"
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base tracking-wide outline-none focus:border-mint-500"
				placeholder="09171234567"
			/>
			<span class="mt-1.5 block text-xs text-slate-500">PH numbers only. Used for payouts.</span>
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
				minlength="8"
				autocomplete="new-password"
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none focus:border-mint-500"
				placeholder="At least 8 characters"
			/>
		</label>

		<button
			type="submit"
			class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 transition hover:bg-mint-400"
		>
			<Icon name="sprout" size={17} />
			Create account
		</button>
	</form>

	<p class="mt-6 text-center text-sm text-slate-400">
		Already have one? <a href="/login" class="font-semibold text-mint-400 hover:underline">Log in</a>
	</p>
</div>
