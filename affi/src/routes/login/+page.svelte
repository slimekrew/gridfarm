<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { toast } from '#lib/toast.svelte';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { form }: { data: PageData; form: ActionData } = $props();

	$effect(() => {
		if (form?.error) toast('error', form.error);
	});
</script>

<svelte:head>
	<title>Affiliate login — EarnValley</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<div class="enter mb-6">
		<Brand size="md" />
	</div>

	<div class="enter panel p-6 sm:p-7" style="--d:40ms">
		<p class="text-[11px] font-bold uppercase tracking-[0.12em] text-forest-600">Affiliate program</p>
		<h1 class="mt-1 text-3xl">Promoter login</h1>
		<p class="mt-2 text-sm leading-relaxed text-ink-500">
			Affiliate accounts are created by the EarnValley admin. Contact the admin if you need an account
			or forgot your username.
		</p>

		<form method="POST" class="mt-6 space-y-4">
			<label class="block">
				<span class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-700">
					<Icon name="user" size={14} class="text-ink-400" />
					Username
				</span>
				<input
					name="username"
					type="text"
					required
					autocomplete="username"
					spellcheck="false"
					value={form && 'username' in form ? form.username : ''}
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
					placeholder="your username"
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
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
					placeholder="Your password"
				/>
			</label>

			<button
				type="submit"
				class="pressable inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3.5 text-base font-bold text-white shadow-[0_14px_28px_-16px_rgba(10,168,142,0.8)] hover:brightness-105"
			>
				<Icon name="arrow-up-right" size={17} />
				Log in
			</button>
		</form>

		<div class="mt-5 rounded-xl border border-dashed border-line-strong bg-tray/70 px-4 py-3 text-xs leading-relaxed text-ink-500">
			No sign-up here. Forgot your password? Message the admin to reset or recreate your affiliate account.
		</div>
	</div>

	<p class="mt-6 text-center text-xs text-ink-400">
		<a href="https://earnvalley.xyz" class="font-semibold text-forest-600 underline-offset-2 hover:underline">earnvalley.xyz</a>
	</p>
</div>
