<script lang="ts">
	import type { PageData } from './$types';
	import { money, shortDateTime } from '#lib/format';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Welcome bonus — GridFarm</title>
</svelte:head>

<div class="space-y-5">
	<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5">
		<div class="flex items-start justify-between gap-4">
			<div>
				<h1 class="text-xl font-bold tracking-tight">Welcome bonus</h1>
				<p class="mt-1 text-sm text-slate-400">
					{money(100)} in four stages of {money(25)}. Each stage unlocks on a different action — none of them
					are automatic.
				</p>
			</div>
			<div class="text-right">
				<p class="text-2xl font-black text-mint-400">{money(data.unlockedTotal)}</p>
				<p class="text-xs text-slate-500">of {money(data.total)}</p>
			</div>
		</div>

		<div class="mt-4 flex items-center gap-3">
			<div class="h-2 flex-1 overflow-hidden rounded-full bg-ink-800">
				<div
					class="h-full rounded-full bg-mint-500"
					style="width: {Math.round((data.unlockedTotal / data.total) * 100)}%"
				></div>
			</div>
			<span class="text-xs text-slate-400">{data.activeDays} active day{data.activeDays === 1 ? '' : 's'}</span>
		</div>
	</div>

	<div class="space-y-3">
		{#each data.stages as stage}
			{@const done = stage.status === 'UNLOCKED'}
			<div class="rounded-2xl border p-5 {done ? 'border-mint-500/40 bg-mint-500/[0.06]' : 'border-ink-700 bg-ink-900'}">
				<div class="flex items-start justify-between gap-4">
					<div class="flex items-start gap-3">
						<div
							class="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-bold {done
								? 'bg-mint-500 text-ink-950'
								: 'bg-ink-800 text-slate-500'}"
						>
							{stage.stage}
						</div>
						<div>
							<p class="font-semibold">{stage.label}</p>
							<p class="mt-0.5 text-sm text-slate-400">{stage.hint}</p>
							{#if done}
								<p class="mt-1 text-xs text-mint-400">
									Unlocked {shortDateTime(stage.unlockedAt)} as
									{stage.kind === 'CREDIT' ? 'upgrade credit' : 'cash'}
								</p>
							{/if}
						</div>
					</div>
					<p class="shrink-0 font-bold {done ? 'text-mint-400' : 'text-slate-500'}">{money(stage.amount)}</p>
				</div>
			</div>
		{/each}
	</div>

	<div class="rounded-2xl border border-ink-700 bg-ink-900 p-5 text-sm text-slate-400">
		<p class="font-semibold text-slate-200">Why the stages exist</p>
		<ul class="mt-2 list-disc space-y-1 pl-5">
			<li>A verified number is worth {money(25)}. It is the only stage that does not need a purchase.</li>
			<li>
				Buying Sprout pays the second {money(25)} as upgrade credit instead of cash — it can only discount a
				Grower, never be withdrawn.
			</li>
			<li>Stage three fires the morning your first payout clears. Stage four needs seven separate days.</li>
		</ul>
	</div>
</div>
