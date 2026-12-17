<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import AdminHeader from '../../lib/AdminHeader.svelte';
	import { NOTIFICATION_LIMITS } from '#lib/notifications';
	import { shortDateTime } from '#lib/format';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	$effect(() => {
		if (form?.error) toast('error', form.error);
		else if (form?.sent) toast('success', 'Notification sent to everyone.');
	});
</script>

<svelte:head>
	<title>Notifications — EarnValley Admin</title>
</svelte:head>

<AdminHeader email={data.email} appUrl={data.appUrl} />

<main class="mx-auto max-w-5xl space-y-5 px-4 py-6">
	<div>
		<h1 class="flex items-center gap-2.5 text-2xl">
			<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200 text-forest-700">
				<Icon name="bell" size={18} />
			</span>
			Notifications
		</h1>
		<p class="mt-1.5 max-w-2xl text-sm text-ink-500">
			Broadcast an announcement to every signed-in user. It shows in the bell popup in the site header,
			with an unread count badge until the user opens it.
		</p>
	</div>

	<div class="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
		<form method="POST" action="?/send" class="panel space-y-4 p-5">
			<label class="block">
				<span class="mb-1.5 block text-sm font-medium text-ink-700">Title</span>
				<input
					name="title"
					type="text"
					required
					maxlength={NOTIFICATION_LIMITS.title}
					placeholder="EarnValley update"
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				/>
			</label>

			<label class="block">
				<span class="mb-1.5 block text-sm font-medium text-ink-700">Content</span>
				<span class="mb-1.5 block text-xs text-ink-400">Plain text; line breaks are preserved.</span>
				<textarea
					name="content"
					required
					rows="6"
					maxlength={NOTIFICATION_LIMITS.body}
					placeholder="Write the announcement users will see..."
					class="w-full rounded-xl border border-line-strong bg-tray px-4 py-3 text-base leading-relaxed transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
				></textarea>
			</label>

			<div class="flex items-center gap-2 rounded-xl border border-dashed border-line-strong px-4 py-3 text-xs text-ink-500">
				<Icon name="send" size={14} class="text-forest-600" />
				Sends to every user at once. Everyone sees it on their next page load.
			</div>

			<button
				type="submit"
				class="pressable inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-forest-700 px-4 py-3 text-sm font-bold text-white hover:bg-forest-600"
			>
				<Icon name="send" size={15} />
				Send to everyone
			</button>
		</form>

		<section class="panel h-fit p-5">
			<p class="label mb-3">Recently sent</p>
			{#if data.recent.length === 0}
				<div class="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-ink-400">
					No notifications sent yet.
				</div>
			{:else}
				<ul class="space-y-2">
					{#each data.recent as item (item.id)}
						<li class="rounded-xl border border-line bg-tray px-3.5 py-3">
							<div class="flex items-start justify-between gap-2">
								<p class="text-sm font-bold text-ink-900">{item.title}</p>
								<span class="shrink-0 text-[10px] font-medium uppercase tracking-wide text-ink-400">
									{shortDateTime(item.createdAt)}
								</span>
							</div>
							<p class="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink-600">{item.body}</p>
							<div class="mt-2.5 flex flex-wrap items-center gap-2 border-t border-dashed border-line-strong pt-2.5">
								<span
									class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold {item.seenCount > 0
										? 'bg-forest-100 text-forest-700'
										: 'bg-line text-ink-500'}"
								>
									<Icon name="check-circle" size={11} />
									Seen by {item.seenCount}/{item.totalUsers}
								</span>
								{#if item.seenBy.length > 0}
									<details class="group w-full">
										<summary class="cursor-pointer list-none text-[11px] font-semibold text-forest-700 hover:text-forest-600">
											Show who has seen it
										</summary>
										<ul class="mt-2 space-y-1">
											{#each item.seenBy as reader (reader.email)}
												<li class="flex items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-1.5 text-[11px]">
													<span class="truncate text-ink-700">{reader.email}</span>
													<span class="shrink-0 text-ink-400">{shortDateTime(reader.readAt)}</span>
												</li>
											{/each}
										</ul>
									</details>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
</main>
