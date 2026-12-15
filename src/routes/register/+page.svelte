<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { money } from '#lib/format';
	import { SIGNUP_BONUS } from '#lib/config';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// A rejected signup echoes the fields back so nobody retypes them.
	const lastEmail = $derived(form && 'email' in form ? form.email : '');
	const lastPhone = $derived(form && 'phone' in form ? form.phone : '');
</script>

<svelte:head>
	<title>Create account — EarnValley</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<div class="enter mb-8">
		<Brand size="md" />
	</div>

	<div class="enter rounded-[20px] border border-mint-500/30 bg-mint-500/[0.06] px-4 py-3" style="--d:40ms">
		<p class="flex items-center gap-2 text-sm font-semibold text-mint-400">
			<Icon name="gift" size={15} />
			{money(SIGNUP_BONUS)} cash, straight away
		</p>
		<p class="mt-0.5 text-sm text-moss-400">Credited on signup. No stages, no conditions.</p>
	</div>

	<h1 class="enter mt-6 text-3xl" style="--d:80ms">Create your account</h1>
	<p class="enter-fade mt-1 text-sm text-moss-400">One number, one account.</p>

	{#if form?.error}
		<div
			class="enter-pop mt-5 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
		>
			<Icon name="alert" size={15} class="mt-0.5 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}

	{#if data.ref}
		<p class="enter-fade mt-4 flex items-center gap-1.5 text-xs text-moss-500">
			<Icon name="users" size={12} />
			Invited with code <span class="num text-moss-300">{data.ref}</span>
		</p>
	{/if}

	<form method="POST" class="mt-6 space-y-4">
		<input type="hidden" name="ref" value={data.ref} />

		<label class="block">
			<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-moss-300">
				<Icon name="user" size={14} class="text-moss-500" />
				Email
			</span>
			<input
				name="email"
				type="email"
				required
				autocomplete="email"
				spellcheck="false"
				value={lastEmail}
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none transition focus:border-mint-500"
				placeholder="you@email.com"
			/>
		</label>

		<label class="block">
			<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-moss-300">
				<Icon name="phone" size={14} class="text-moss-500" />
				Mobile number
			</span>
			<input
				name="phone"
				type="tel"
				required
				autocomplete="tel"
				value={lastPhone}
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base tracking-wide outline-none transition focus:border-mint-500"
				placeholder="09171234567"
			/>
			<span class="mt-1.5 block text-xs text-moss-500">PH numbers only. Used for payouts.</span>
		</label>

		<label class="block">
			<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-moss-300">
				<Icon name="lock" size={14} class="text-moss-500" />
				Password
			</span>
			<input
				name="password"
				type="password"
				required
				minlength="8"
				autocomplete="new-password"
				class="w-full rounded-xl border border-ink-600 bg-ink-900 px-4 py-3 text-base outline-none transition focus:border-mint-500"
				placeholder="At least 8 characters"
			/>
		</label>

		<button
			type="submit"
			class="pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-base font-bold text-ink-950 hover:bg-mint-400"
		>
			<Icon name="sprout" size={17} />
			Create account
		</button>
	</form>

	<p class="mt-6 text-center text-sm text-moss-400">
		Already have one? <a href="/login" class="font-semibold text-mint-400 hover:underline">Log in</a>
	</p>
</div>
