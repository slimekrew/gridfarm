<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDate, redactEmail } from '#lib/format';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import EmptyArt from '#lib/components/EmptyArt.svelte';
	import PlotStages from '#lib/components/PlotStages.svelte';

	let { data }: { data: PageData } = $props();

	let copied = $state(false);
	let shared = $state(false);

	const stage: Record<string, 1 | 2 | 3 | 4> = { t1: 1, t2: 2, t3: 3, t4: 4 };

	const link = $derived(`${data.origin}/register?ref=${data.code ?? ''}`);
	const message = $derived(`Grow a farm with me on EarnValley — ₱50 free when you sign up: ${link}`);

	async function copy() {
		try {
			await navigator.clipboard.writeText(link);
			copied = true;
			toast('success', 'Invite link copied to clipboard.');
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
	<section class="enter hero-card relative overflow-hidden rounded-[22px] p-5 sm:p-6">
		<div class="relative">
			<h1 class="flex items-center gap-2.5 text-2xl text-white">
				<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-400 text-forest-900">
					<Icon name="users" size={18} />
				</span>
				Invite &amp; earn
			</h1>
			<p class="mt-1.5 max-w-md text-sm text-white/70">
				You get <span class="font-semibold text-lime-400">{data.percent}</span> of every farm a friend buys — paid
				straight into your earned balance.
			</p>
		</div>

		<div class="relative mt-5 rounded-xl border border-white/10 bg-forest-950/50 p-3.5">
			<p class="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/55">Your invite code</p>
			<div class="mt-1.5 flex items-center justify-between gap-2">
				<p class="num text-lg font-semibold tracking-[0.14em] text-lime-400">{data.code ?? '—'}</p>
				<button
					type="button"
					onclick={copy}
					class="pressable inline-flex items-center gap-1.5 rounded-full bg-lime-400 px-3.5 py-2 text-xs font-bold text-forest-900 hover:bg-lime-300"
				>
					<Icon name={copied ? 'check' : 'copy'} size={12} stroke={2.2} />
					{copied ? 'Copied' : 'Copy link'}
				</button>
			</div>
			<p class="num mt-2 truncate rounded-lg bg-forest-950/60 px-2.5 py-1.5 text-[11px] text-white/55">{link}</p>
			<span class="sr-only" aria-live="polite">{copied ? 'Link copied to clipboard' : shared ? 'Shared' : ''}</span>
		</div>

		<div class="relative mt-3.5 flex flex-wrap gap-2">
			<button
				type="button"
				onclick={share}
				class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
			>
				<Icon name="share" size={13} />
				{shared ? 'Shared' : 'Share'}
			</button>
			<a
				href="sms:?&body={encodeURIComponent(message)}"
				class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
			>
				<Icon name="phone" size={13} />
				SMS
			</a>
			<a
				href="viber://forward?text={encodeURIComponent(message)}"
				class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
			>
				<Icon name="send" size={13} />
				Viber
			</a>
			<a
				href="https://www.facebook.com/sharer/sharer.php?u={encodeURIComponent(link)}"
				target="_blank"
				rel="noopener noreferrer"
				class="pressable inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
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
		<div class="rounded-[14px] border border-lime-500/50 bg-lime-200 p-3.5">
			<p class="label text-[10px] text-forest-700">Commission</p>
			<p class="num mt-1 text-xl font-semibold text-forest-700 sm:text-2xl">{money(data.stats.earned)}</p>
		</div>
	</div>

	<section class="enter panel p-5">
		<h2 class="flex items-center gap-2 text-base">
			<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-forest-600">
				<Icon name="percent" size={15} />
			</span>
			What each tier pays you
		</h2>
		<ul class="mt-3 divide-y divide-line">
			{#each data.ladder as tier}
				<li class="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
					<span class="flex items-center gap-2.5 text-ink-700">
						<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray">
							<PlotStages stage={stage[tier.id]} size={18} />
						</span>
						<span class="font-medium">{tier.name}</span>
						<span class="num text-xs text-ink-400">{money(tier.price)}</span>
					</span>
					<span class="num font-semibold text-forest-600">+{money(tier.commission)}</span>
				</li>
			{/each}
		</ul>
	</section>

	<section class="enter panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-line px-4 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="inbox" size={15} />
				</span>
				Friends joined
			</h2>
			<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">{data.stats.invited}</span>
		</div>
		{#if data.stats.invitees.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="friends" size={48} class="shrink-0" />
				<p class="text-sm text-ink-500">Nobody yet. Share the link above.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-line">
				{#each data.stats.invitees as person}
					<li class="flex items-center justify-between gap-3 px-4 py-3.5">
						<div class="min-w-0">
							<p class="truncate text-sm font-medium text-ink-800">{redactEmail(person.email)}</p>
							<p class="num text-xs text-ink-400">{shortDate(person.joinedAt)}</p>
						</div>
						<div class="shrink-0 text-right">
							{#if person.bought > 0}
								<p class="num text-sm font-semibold text-forest-600">+{money(person.commission)}</p>
								<p class="num text-xs text-ink-400">{money(person.bought)} bought</p>
							{:else}
								<p class="text-xs text-ink-400">no farm yet</p>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
