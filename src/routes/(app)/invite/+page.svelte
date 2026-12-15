<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDate } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';
	import EmptyArt from '#lib/components/EmptyArt.svelte';

	let { data }: { data: PageData } = $props();

	let copied = $state(false);
	let shared = $state(false);

	const link = $derived(`${data.origin}/register?ref=${data.code ?? ''}`);
	const message = $derived(`Grow a farm with me on EarnValley — ₱50 free when you sign up: ${link}`);

	async function copy() {
		try {
			await navigator.clipboard.writeText(link);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			copied = false;
		}
	}

	async function share() {
		if (!navigator.share) return copy();
		try {
			await navigator.share({ title: 'EarnValley', text: message, url: link });
			shared = true;
			setTimeout(() => (shared = false), 1800);
		} catch {
			/* dismissed — nothing to report */
		}
	}
</script>

<svelte:head>
	<title>Invite &amp; earn — EarnValley</title>
</svelte:head>

<div class="space-y-4">
	<section class="enter lit relative overflow-hidden rounded-[20px] border border-ink-700 bg-ink-900 p-5 sm:p-6">
		<div class="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-mint-500/10 blur-2xl"></div>

		<div class="relative">
			<h1 class="flex items-center gap-2 text-2xl">
				<Icon name="users" size={19} class="text-mint-400" />
				Invite &amp; earn
			</h1>
			<p class="mt-1 max-w-md text-sm text-moss-400">
				You get <span class="font-semibold text-mint-400">{data.percent}</span> of every farm a friend buys — paid
				straight into your earned balance.
			</p>
		</div>

		<div class="recessed relative mt-5 p-3">
			<p class="label text-[10px]">Your invite code</p>
			<div class="mt-1 flex items-center justify-between gap-2">
				<p class="num text-lg font-semibold tracking-[0.14em] text-mint-400">{data.code ?? '—'}</p>
				<button
					type="button"
					onclick={copy}
					aria-live="polite"
					class="pressable inline-flex items-center gap-1.5 rounded-lg bg-mint-500 px-3 py-1.5 text-xs font-bold text-ink-950 hover:bg-mint-400"
				>
					<Icon name={copied ? 'check' : 'copy'} size={12} />
					{copied ? 'Copied ✓' : 'Copy link'}
				</button>
			</div>

			<!-- The URL is reference, not content: a clipped pill, not a paragraph. -->
			<p class="mt-1.5 truncate rounded-md bg-ink-950/60 px-2 py-1 text-[11px] text-moss-500">{link}</p>
		</div>

		<div class="relative mt-3 flex flex-wrap gap-2">
			<button
				type="button"
				onclick={share}
				class="pressable inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-semibold text-moss-200 hover:bg-ink-800"
			>
				<Icon name="share" size={13} />
				{shared ? 'Shared' : 'Share'}
			</button>
			<a
				href="sms:?&body={encodeURIComponent(message)}"
				class="pressable inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-semibold text-moss-200 hover:bg-ink-800"
			>
				<Icon name="phone" size={13} />
				SMS
			</a>
			<a
				href="viber://forward?text={encodeURIComponent(message)}"
				class="pressable inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-semibold text-moss-200 hover:bg-ink-800"
			>
				<Icon name="send" size={13} />
				Viber
			</a>
			<a
				href="https://www.facebook.com/sharer/sharer.php?u={encodeURIComponent(link)}"
				target="_blank"
				rel="noopener noreferrer"
				class="pressable inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-semibold text-moss-200 hover:bg-ink-800"
			>
				<Icon name="users" size={13} />
				Facebook
			</a>
		</div>
	</section>

	<div class="stagger grid grid-cols-3 gap-2.5">
		<div class="panel p-3.5">
			<p class="label text-[10px]">Invited</p>
			<p class="num mt-1 text-xl font-semibold sm:text-2xl">{data.stats.invited}</p>
		</div>
		<div class="panel p-3.5">
			<p class="label text-[10px]">Bought</p>
			<p class="num mt-1 text-xl font-semibold sm:text-2xl">{data.stats.active}</p>
		</div>
		<div class="lit rounded-[20px] border border-mint-500/25 bg-mint-500/[0.06] p-3.5">
			<p class="label text-[10px]">Commission</p>
			<p class="num mt-1 text-xl font-semibold text-mint-400 sm:text-2xl">{money(data.stats.earned)}</p>
		</div>
	</div>

	<section class="enter panel p-5">
		<h2 class="flex items-center gap-2 text-base">
			<Icon name="percent" size={15} class="text-mint-400" />
			What each tier pays you
		</h2>
		<ul class="mt-3 divide-y divide-ink-800">
			{#each data.ladder as tier}
				<li class="flex items-center justify-between py-2 text-sm first:pt-0 last:pb-0">
					<span class="flex items-center gap-2 text-moss-300">
						<Icon name="sprout" size={13} class="text-moss-600" />
						{tier.name}
						<span class="num text-xs text-moss-500">{money(tier.price)}</span>
					</span>
					<span class="num font-semibold text-mint-400">+{money(tier.commission)}</span>
				</li>
			{/each}
		</ul>
	</section>

	<section class="enter panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-ink-800 px-4 py-3">
			<h2 class="flex items-center gap-2 text-base">
				<Icon name="inbox" size={15} class="text-moss-500" />
				Friends joined
			</h2>
			<span class="num text-xs text-moss-500">{data.stats.invited}</span>
		</div>
		{#if data.stats.invitees.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="friends" size={44} class="shrink-0 text-moss-500" />
				<p class="text-sm text-moss-400">Nobody yet. Share the link above.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-ink-800">
				{#each data.stats.invitees as person}
					<li class="flex items-center justify-between gap-3 px-4 py-3">
						<div class="min-w-0">
							<p class="truncate text-sm text-moss-200">{person.email}</p>
							<p class="num text-xs text-moss-500">{shortDate(person.joinedAt)}</p>
						</div>
						<div class="shrink-0 text-right">
							{#if person.bought > 0}
								<p class="num text-sm font-semibold text-mint-400">+{money(person.commission)}</p>
								<p class="num text-xs text-moss-500">{money(person.bought)} bought</p>
							{:else}
								<p class="text-xs text-moss-500">no farm yet</p>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
