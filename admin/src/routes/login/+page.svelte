<script lang="ts">
	import type { ActionData, PageData } from './$types';
	import { toast } from '#lib/toast.svelte';
	import Brand from '#lib/components/Brand.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	$effect(() => {
		if (form?.error) toast('error', form.error);
	});
</script>

<svelte:head>
	<title>Admin log in — EarnValley</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
	<div class="enter mb-6 flex items-center justify-between gap-3">
		<Brand size="md" />
		<span class="rounded-full border border-honey-300 bg-honey-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-honey-600">
			Admin
		</span>
	</div>

	<div class="enter panel p-6 sm:p-7" style="--d:50ms">
		<h1 class="text-3xl">Payout desk</h1>
		<p class="enter-fade mt-1 text-sm text-ink-500">Admin accounts only. Sign in to clear the queue.</p>

		<form method="POST" class="mt-6 space-y-4">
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
					value={form?.email ?? ''}
					placeholder="admin@email.com…"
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
			<button
				type="submit"
				class="pressable inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3.5 text-base font-bold text-white shadow-[0_14px_28px_-16px_rgba(10,168,142,0.8)] hover:brightness-105"
			>
				<Icon name="arrow-right" size={17} />
				Log in
			</button>
		</form>

		<p class="mt-6 text-center text-sm text-ink-500">
			<a href={data.appUrl + '/dashboard'} class="font-semibold text-forest-600 underline-offset-2 hover:underline">
				Back to EarnValley
			</a>
		</p>
	</div>
</div>
