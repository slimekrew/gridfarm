<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PopupCrops from '#lib/components/PopupCrops.svelte';
	import AdminHeader from '../../lib/AdminHeader.svelte';
	import { POPUP_LIMITS } from '#lib/popup';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	$effect(() => {
		if (form?.error) toast('error', form.error);
		else if (form?.saved) toast('success', 'Popup settings saved.');
	});
</script>

<svelte:head>
	<title>Dashboard popup — EarnValley Admin</title>
</svelte:head>

<AdminHeader email={data.email} appUrl={data.appUrl} />

<main class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div>
		<h1 class="flex items-center gap-2.5 text-2xl">
			<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200 text-forest-700">
				<Icon name="sparkles" size={18} />
			</span>
			Dashboard popup
		</h1>
		<p class="mt-1.5 max-w-2xl text-sm text-ink-500">
			Shown on <span class="num text-ink-700">/dashboard</span> once per site load. Edit the copy, button,
			and whether it is enabled. The crop illustration is fixed and cannot be changed or removed.
		</p>
	</div>

	<div class="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
		<form method="POST" action="?/save" class="panel space-y-4 p-5">
			<label class="flex items-center justify-between gap-3 rounded-xl border border-line bg-tray px-4 py-3">
				<span>
					<span class="block text-sm font-semibold">Show popup on dashboard</span>
					<span class="mt-0.5 block text-xs text-ink-500">Turn off to hide it for every user.</span>
				</span>
				<input
					type="checkbox"
					name="enabled"
					checked={data.popup.enabled}
					class="h-5 w-5 accent-forest-600"
				/>
			</label>

			<label class="block">
				<span class="mb-1.5 block text-sm font-medium text-ink-700">Title</span>
				<span class="mb-1.5 block text-xs text-ink-400">Supports &lt;b&gt;bold&lt;/b&gt;, &lt;i&gt;italic&lt;/i&gt;, &lt;u&gt;underline&lt;/u&gt;, &lt;s&gt;strike&lt;/s&gt; and &lt;a href="https://..."&gt;links&lt;/a&gt;.</span>
				<input
					name="title"
					type="text"
					required
					maxlength={POPUP_LIMITS.title}
					value={data.popup.title}
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				/>
			</label>

			<label class="block">
				<span class="mb-1.5 block text-sm font-medium text-ink-700">Message</span>
				<span class="mb-1.5 block text-xs text-ink-400">Same markup allowed; line breaks are preserved.</span>
				<textarea
					name="body"
					required
					rows="5"
					maxlength={POPUP_LIMITS.body}
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base leading-relaxed transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				>{data.popup.body}</textarea>
			</label>

			<div class="grid gap-4 sm:grid-cols-2">
				<label class="block">
					<span class="mb-1.5 block text-sm font-medium text-ink-700">Button label</span>
					<input
						name="ctaLabel"
						type="text"
						required
						maxlength={POPUP_LIMITS.ctaLabel}
						value={data.popup.ctaLabel}
						class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
					/>
				</label>
				<label class="block">
					<span class="mb-1.5 block text-sm font-medium text-ink-700">Button link</span>
					<input
						name="ctaHref"
						type="text"
						required
						maxlength={POPUP_LIMITS.ctaHref}
						value={data.popup.ctaHref}
						placeholder="/farm"
						class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
					/>
					<span class="mt-1 block text-xs text-ink-400">Any link: https://..., mailto:, tel:, or a same-site path like /farm.</span>
				</label>
			</div>

			<div class="flex items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3">
				<div>
					<p class="text-sm font-semibold">Illustration — crop vectors</p>
					<p class="mt-0.5 text-xs text-ink-500">Locked default artwork. No remove or replace option.</p>
				</div>
				<span class="inline-flex items-center gap-1 rounded-full bg-tray px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-500">
					<Icon name="lock" size={11} />
					Locked
				</span>
			</div>

			<button
				type="submit"
				class="pressable inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-forest-700 px-4 py-3 text-sm font-bold text-white hover:bg-forest-600"
			>
				<Icon name="check" size={15} />
				Save popup
			</button>
		</form>

		<section class="panel h-fit p-5">
			<p class="label mb-3">Preview</p>
			<div class="overflow-hidden rounded-[20px] border border-line bg-card shadow-[0_18px_40px_-28px_rgba(4,38,28,0.5)]">
				<div class="bg-gradient-to-br from-forest-100 via-lime-200/60 to-honey-100 px-4 pb-4 pt-5">
					<div class="mx-auto flex h-24 max-w-[16rem] items-center justify-center rounded-2xl border border-white/70 bg-white/80">
						<PopupCrops />
					</div>
				</div>
				<div class="p-4">
					<h2 class="text-xl leading-tight">{@html data.popup.title}</h2>
					<div class="mt-2 text-sm leading-relaxed text-ink-600">{@html data.popup.body}</div>
					<div class="mt-4 flex flex-wrap items-center gap-2">
						<span class="inline-flex items-center gap-1.5 rounded-full bg-forest-700 px-3.5 py-2 text-xs font-bold text-white">
							{data.popup.ctaLabel}
							<Icon name="arrow-right" size={13} class="text-lime-400" />
						</span>
						<span class="rounded-full px-3 py-2 text-xs font-semibold text-ink-500">Maybe later</span>
					</div>
				</div>
			</div>
			<p class="mt-3 text-xs text-ink-400">
				Status: <span class="font-semibold text-ink-600">{data.popup.enabled ? 'Enabled' : 'Disabled'}</span>
				· link <span class="num">{data.popup.ctaHref}</span>
			</p>
		</section>
	</div>
</main>
