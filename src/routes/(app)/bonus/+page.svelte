<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDateTime } from '#lib/format';
	import Icon from '#lib/components/Icon.svelte';

	let { data }: { data: PageData } = $props();

	const stageIcon: Record<number, 'phone' | 'sprout' | 'banknote' | 'layers'> = {
		1: 'phone',
		2: 'sprout',
		3: 'banknote',
		4: 'layers'
	};
</script>

<svelte:head>
	<title>Welcome bonus — EarnValley</title>
</svelte:head>

<div class="space-y-5">
	<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
		<div class="flex items-start justify-between gap-4">
			<div>
				<h1 class="flex items-center gap-2 text-2xl">
					<Icon name="gift" size={19} class="text-mint-400" />
					Welcome bonus
				</h1>
				<p class="mt-1 max-w-md text-sm text-slate-400">
					<span class="num text-slate-200">{money(100)}</span> in four stages of
					<span class="num text-slate-200">{money(25)}</span>. Each stage unlocks on a different action — none of
					them are automatic.
				</p>
			</div>
			<div class="text-right">
				<p class="num text-2xl font-semibold tracking-tight text-mint-400">{money(data.unlockedTotal)}</p>
				<p class="num text-xs text-slate-500">of {money(data.total)}</p>
			</div>
		</div>

		<div class="mt-4 flex items-center gap-3">
			<div class="h-2 flex-1 overflow-hidden rounded-full bg-ink-800">
				<div
					class="h-full rounded-full bg-gradient-to-r from-mint-600 to-mint-400"
					style="width: {Math.round((data.unlockedTotal / data.total) * 100)}%"
				></div>
			</div>
			<span class="num text-xs text-slate-400">{data.activeDays} active day{data.activeDays === 1 ? '' : 's'}</span>
		</div>
	</div>

	<div class="space-y-3">
		{#each data.stages as stage}
			{@const done = stage.status === 'UNLOCKED'}
			<div
				class="rounded-2xl border p-5 {done ? 'border-mint-500/40 bg-mint-500/[0.06]' : 'border-ink-700 bg-ink-900'}"
			>
				<div class="flex items-start justify-between gap-4">
					<div class="flex items-start gap-3">
						<div
							class="grid h-9 w-9 shrink-0 place-items-center rounded-lg {done
								? 'bg-mint-500 text-ink-950'
								: 'bg-ink-800 text-slate-500'}"
						>
							<Icon name={done ? 'check' : (stageIcon[stage.stage] ?? 'gift')} size={17} />
						</div>
						<div>
							<p class="font-semibold">{stage.label}</p>
							<p class="mt-0.5 text-sm text-slate-400">{stage.hint}</p>
							{#if done}
								<p class="mt-1 flex items-center gap-1.5 text-xs text-mint-400">
									<Icon name="check" size={12} />
									Unlocked <span class="num">{shortDateTime(stage.unlockedAt)}</span> as
									{stage.kind === 'CREDIT' ? 'upgrade credit' : 'cash'}
								</p>
							{/if}
						</div>
					</div>
					<p class="num shrink-0 font-semibold {done ? 'text-mint-400' : 'text-slate-500'}">{money(stage.amount)}</p>
				</div>
			</div>
		{/each}
	</div>

	<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5 text-sm text-slate-400">
		<p class="flex items-center gap-2 font-semibold text-slate-200">
			<Icon name="sparkles" size={15} class="text-mint-400" />
			Why the stages exist
		</p>
		<ul class="mt-2 space-y-1.5 pl-1">
			<li class="flex gap-2">
				<Icon name="phone" size={13} class="mt-1 shrink-0 text-slate-600" />
				<span>A verified number is worth <span class="num text-slate-300">{money(25)}</span>. It is the only stage that does not need a purchase.</span>
			</li>
			<li class="flex gap-2">
				<Icon name="sprout" size={13} class="mt-1 shrink-0 text-slate-600" />
				<span>
					Buying Sprout pays the second <span class="num text-slate-300">{money(25)}</span> as upgrade credit
					instead of cash — it can only discount a Grower, never be withdrawn.
				</span>
			</li>
			<li class="flex gap-2">
				<Icon name="clock" size={13} class="mt-1 shrink-0 text-slate-600" />
				<span>Stage three fires the morning your first payout clears. Stage four needs seven separate days.</span>
			</li>
		</ul>
	</div>
</div>
