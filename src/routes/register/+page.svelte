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
	<div class="enter mb-6">
		<Brand size="md" />
	</div>

	<div class="enter rounded-2xl border border-lime-500/60 bg-lime-200 px-4 py-3.5" style="--d:40ms">
		<p class="flex items-center gap-2 text-sm font-bold text-forest-800">
			<Icon name="gift" size={16} />
			{money(SIGNUP_BONUS)} cash, straight away
		</p>
		<p class="mt-0.5 text-sm text-forest-700/80">Credited on signup. No stages, no conditions.</p>
	</div>

	<div class="enter panel mt-4 p-6 sm:p-7" style="--d:70ms">
		<h1 class="text-3xl">Create your account</h1>
		<p class="enter-fade mt-1 text-sm text-ink-500">One number, one account.</p>

		{#if form?.error}
			<div
				class="enter-pop mt-5 flex items-start gap-2 rounded-2xl border border-coral-300 bg-coral-100 px-4 py-3 text-sm font-medium text-coral-600"
				role="alert"
			>
				<Icon name="alert" size={16} class="mt-0.5 shrink-0" />
				<span>{form.error}</span>
			</div>
		{/if}

		{#if data.ref}
			<p class="enter-fade mt-3 flex items-center gap-1.5 text-xs text-ink-400">
				<Icon name="users" size={12} />
				Invited with code <span class="num font-semibold text-ink-700">{data.ref}</span>
			</p>
		{/if}

		<form method="POST" class="mt-6 space-y-4">
			<input type="hidden" name="ref" value={data.ref} />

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
					value={lastEmail}
					class="w-full rounded-2xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
					placeholder="you@email.com…"
				/>
			</label>

			<label class="block">
				<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-700">
					<Icon name="phone" size={14} class="text-ink-400" />
					Mobile number
				</span>
				<input
					name="phone"
					type="tel"
					required
					autocomplete="tel"
					inputmode="numeric"
					value={lastPhone}
					class="w-full rounded-2xl border border-line-strong bg-tray px-4 py-3 text-base tracking-wide transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
					placeholder="0917 123 4567…"
				/>
				<span class="mt-1.5 block text-xs text-ink-400">PH numbers only. Used for payouts.</span>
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
					minlength="8"
					autocomplete="new-password"
					class="w-full rounded-2xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
					placeholder="At least 8 characters…"
				/>
			</label>

			<button
				type="submit"
				class="pressable inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3.5 text-base font-bold text-white shadow-[0_14px_28px_-16px_rgba(10,168,142,0.8)] hover:brightness-105"
			>
				<Icon name="sprout" size={17} />
				Create account
			</button>
		</form>

		<p class="mt-6 text-center text-sm text-ink-500">
			Already have one? <a href="/login" class="font-semibold text-forest-600 underline-offset-2 hover:underline">Log in</a>
		</p>
	</div>
</div>
