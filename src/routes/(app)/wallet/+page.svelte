<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import type { PayoutAccount } from './+page.server';
	import { money, shortDateTime, shortDate, redactPhone } from '#lib/format';
	import { feeFor, netOf, WITHDRAW } from '#lib/config';
	import { BANK_BY_CODE, bankByCode, type BankCode } from '#lib/banks';
	import { toast } from '#lib/toast.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import EmptyArt from '#lib/components/EmptyArt.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const earned = $derived(data.account?.earned ?? 0);

	const accountsByBank = $derived(
		Object.fromEntries(data.accounts.map((a) => [a.bankCode, a])) as Partial<
			Record<BankCode, PayoutAccount>
		>
	);
	const connectedBanks = $derived(data.banks.filter((b) => Boolean(accountsByBank[b.code])));

	let amount = $state<number>(WITHDRAW.min);
	let editing = $state<BankCode | null>(null);
	let formNumber = $state('');
	let formName = $state('');
	let chosenBank = $state<BankCode | null>(null);
	let dropdownOpen = $state(false);

	const chosenAccount = $derived(chosenBank ? (accountsByBank[chosenBank] ?? null) : null);
	const chosenMeta = $derived(chosenBank ? BANK_BY_CODE[chosenBank] : null);
	const hasPayout = $derived(Boolean(chosenAccount && chosenMeta));

	const fee = $derived(feeFor(amount || 0));
	const net = $derived(netOf(amount || 0));
	const short = $derived(Math.max(0, Math.min(earned, data.withdraw.max)));
	const armable = $derived(
		data.state.canRequest && data.state.hasFarm && earned >= data.withdraw.min && hasPayout
	);

	function openBank(code: BankCode) {
		if (data.payoutLocked) return;
		const existing = accountsByBank[code];
		editing = code;
		formNumber = existing?.accountNumber ?? '';
		formName = existing?.accountName ?? '';
	}

	function closeEditor() {
		editing = null;
	}

	function selectBank(code: BankCode) {
		chosenBank = code;
		dropdownOpen = false;
	}

	const statusTone: Record<string, string> = {
		REQUESTED: 'text-honey-600',
		PROCESSING: 'text-honey-600',
		SENT: 'text-forest-600',
		REJECTED: 'text-coral-600',
		CANCELLED: 'text-ink-400'
	};

	// Keep the selected destination valid when accounts are added or removed.
	$effect(() => {
		if (!chosenBank || !accountsByBank[chosenBank]) {
			chosenBank = connectedBanks[0]?.code ?? null;
		}
	});

	$effect(() => {
		if (!form) return;
		const outcome = form as {
			error?: string;
			bank?: string;
			requested?: number;
			fee?: number;
			amount?: number;
			bankLabel?: string;
			number?: string;
			cancelled?: boolean;
			savedPayout?: boolean;
			removedPayout?: boolean;
		};
		if (outcome.error) {
			toast('error', outcome.error);
			if (outcome.bank) editing = outcome.bank as BankCode;
		} else if (outcome.requested) {
			toast(
				'success',
				`Payout requested to ${outcome.bankLabel} ${redactPhone(outcome.number ?? '')} — ${money(outcome.requested)} after the ${money(outcome.fee ?? 0)} fee.`
			);
		} else if (outcome.cancelled) {
			toast('info', 'Payout request cancelled — funds returned to your balance.');
		} else if (outcome.savedPayout) {
			toast('success', `${outcome.bankLabel} payout account saved.`);
			if (outcome.bank) chosenBank = outcome.bank as BankCode;
			editing = null;
		} else if (outcome.removedPayout) {
			toast('info', `${outcome.bankLabel} payout account removed.`);
			editing = null;
		}
	});
</script>

<svelte:head>
	<title>Wallet — EarnValley</title>
</svelte:head>

<div class="space-y-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="flex items-center gap-2.5 text-2xl">
				<span class="grid h-9 w-9 place-items-center rounded-xl bg-lime-200 text-forest-700">
					<Icon name="wallet" size={18} />
				</span>
				Wallet
			</h1>
			<p class="mt-1.5 text-sm text-ink-500">Farm income and payouts.</p>
		</div>
	</div>

	<!-- Earned balance hero -->
	<div class="hero-card relative overflow-hidden rounded-[20px] p-5">
		<div class="flex items-center justify-between">
			<p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/65">Earned · farms &amp; invites</p>
			<span class="grid h-8 w-8 place-items-center rounded-xl bg-white/10 text-lime-400">
				<Icon name="coins" size={16} />
			</span>
		</div>
		<p class="num mt-1.5 text-3xl font-semibold tracking-tight text-white">{money(earned)}</p>
		<p class="num mt-1.5 text-xs text-white/65">
			{money(data.account?.lifetimeEarned ?? 0)} all time · {money(data.account?.held ?? 0)} in review
		</p>
	</div>

	<!-- Payout accounts: one per bank, switchable between GCash, Maya, GoTyme -->
	<section class="enter panel p-5">
		<div class="flex flex-wrap items-start justify-between gap-2">
			<div>
				<h2 class="flex items-center gap-2 text-lg">
					<span class="grid h-8 w-8 place-items-center rounded-xl bg-forest-100 text-forest-600">
						<Icon name="banknote" size={16} />
					</span>
					Payout details
				</h2>
				<p class="mt-1.5 text-sm text-ink-500">
					<strong class="font-semibold text-ink-700">GCash, Maya, or GoTyme Bank</strong> — add one account for each platform you use. You can only connect one account per bank, and details lock while a payout is in progress.
				</p>
			</div>
			{#if data.payoutLocked}
				<span class="inline-flex items-center gap-1 rounded-full bg-honey-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-honey-600">
					<Icon name="lock" size={10} />
					locked
				</span>
			{/if}
		</div>

		{#if editing === null}
			<!-- Platform picker -->
			<div class="mt-4 grid gap-2.5 sm:grid-cols-3">
				{#each data.banks as bank}
					{@const existing = accountsByBank[bank.code]}
					<button
						type="button"
						onclick={() => openBank(bank.code)}
						disabled={data.payoutLocked}
						class="pressable group flex items-center gap-3 rounded-2xl border p-3.5 text-left transition {existing
							? 'border-forest-400 bg-forest-100/40 hover:border-forest-500'
							: 'border-line-strong bg-tray hover:border-forest-400'} disabled:cursor-not-allowed disabled:opacity-60"
					>
						<span class="grid h-11 w-16 shrink-0 place-items-center overflow-hidden rounded-xl p-1.5 {bank.tileClass}">
							<img src={bank.icon} alt="{bank.label} logo" class="h-full w-full object-contain" />
						</span>
						<span class="min-w-0">
							<span class="block text-sm font-bold text-ink-800">{bank.label}</span>
							{#if existing}
								<span class="num block truncate text-xs font-medium text-forest-600">{existing.accountNumber}</span>
								<span class="block truncate text-[11px] text-ink-400">{existing.accountName}</span>
							{:else}
								<span class="block text-xs text-ink-400">Tap to connect</span>
							{/if}
						</span>
						{#if existing}
							<span class="ml-auto shrink-0 text-forest-600">
								<Icon name="check-circle" size={16} />
							</span>
						{/if}
					</button>
				{/each}
			</div>
			{#if data.payoutLocked}
				<p class="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-honey-600">
					<Icon name="lock" size={12} />
					Payout details are locked while a payout request is in progress. You can edit them again once it finishes or is cancelled.
				</p>
			{/if}
		{:else}
			{@const bank = BANK_BY_CODE[editing]}
			{@const existing = accountsByBank[editing]}
			<!-- Per-bank account form -->
			<div class="mt-4 rounded-2xl border border-line bg-tray/60 p-4">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="flex items-center gap-2.5">
						<span class="grid h-10 w-16 shrink-0 place-items-center overflow-hidden rounded-xl p-1.5 {bank.tileClass}">
							<img src={bank.icon} alt="{bank.label} logo" class="h-full w-full object-contain" />
						</span>
						<div>
							<p class="text-sm font-bold text-ink-800">{bank.name} account</p>
							<p class="text-xs text-ink-500">{existing ? 'Update the connected account' : 'Connect one account for this bank'}</p>
						</div>
					</div>
					<button
						type="button"
						onclick={closeEditor}
						class="pressable inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-3 py-1.5 text-xs font-semibold text-ink-600 hover:border-forest-400 hover:text-forest-700"
					>
						<Icon name="arrow-right" size={12} />
						Back to options
					</button>
				</div>

				<form method="POST" action="?/savePayout" class="mt-4 grid gap-3 sm:grid-cols-[1fr_1.2fr_auto] sm:items-end">
					<input type="hidden" name="bank" value={bank.code} />
					<label class="block">
						<span class="mb-1.5 block text-sm font-medium text-ink-700">{bank.numberLabel}</span>
						<input
							name="number"
							type="tel"
							inputmode="numeric"
							autocomplete="tel"
							required
							bind:value={formNumber}
							readonly={data.payoutLocked}
							class="w-full rounded-xl border border-line-strong bg-card px-4 py-3 text-base tracking-wide transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15 read-only:opacity-60"
							placeholder={bank.placeholder}
						/>
					</label>
					<label class="block">
						<span class="mb-1.5 block text-sm font-medium text-ink-700">Account name</span>
						<input
							name="name"
							type="text"
							autocomplete="name"
							required
							bind:value={formName}
							readonly={data.payoutLocked}
							class="w-full rounded-xl border border-line-strong bg-card px-4 py-3 text-base transition focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15 read-only:opacity-60"
							placeholder="Juan Dela Cruz"
						/>
					</label>
					<button
						type="submit"
						disabled={data.payoutLocked}
						class="pressable inline-flex items-center justify-center gap-1.5 rounded-full bg-forest-700 px-4 py-3 text-sm font-bold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
					>
						<Icon name="check" size={14} />
						Save account
					</button>
				</form>
				<p class="mt-2 text-xs text-ink-400">{bank.hint}</p>

				{#if existing}
					<form
						method="POST"
						action="?/removePayout"
						class="mt-3 border-t border-dashed border-line pt-3"
						onsubmit={(e) => {
							if (!confirm(`Remove your ${bank.label} payout account?`)) e.preventDefault();
						}}
					>
						<input type="hidden" name="bank" value={bank.code} />
						<button
							type="submit"
							disabled={data.payoutLocked}
							class="pressable inline-flex items-center gap-1.5 rounded-full border border-coral-300 px-3 py-1.5 text-xs font-semibold text-coral-600 hover:bg-coral-100 disabled:cursor-not-allowed disabled:opacity-40"
						>
							<Icon name="x" size={12} />
							Remove {bank.label} account
						</button>
					</form>
				{/if}
			</div>
		{/if}
	</section>

	<div class="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
		<!-- Cash out -->
		<section class="enter panel p-5">
			<h2 class="flex items-center gap-2 text-lg">
				<span class="grid h-8 w-8 place-items-center rounded-xl bg-forest-100 text-forest-600">
					<Icon name="send" size={16} />
				</span>
				Cash out
			</h2>

			<p class="mt-2.5 text-sm text-ink-500">
				Min <span class="num font-medium text-ink-700">{money(data.withdraw.min)}</span> · max
				<span class="num font-medium text-ink-700">{money(data.withdraw.max)}</span> ·
				<span class="font-medium text-ink-700">{data.withdraw.dailyLimit} withdrawals per day</span> ·
				<span class="font-medium text-ink-700">11am–11pm PH time</span>
			</p>

			{#if !data.state.hasFarm}
				<!-- Locked state reads as locked: muted, dashed, no solid CTA. -->
				<div class="recessed mt-3 flex items-start gap-3 p-4" role="note">
					<span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-card text-ink-500 ring-1 ring-line">
						<Icon name="lock" size={16} />
					</span>
					<div class="min-w-0">
						<p class="text-sm font-semibold text-ink-800">Plant a farm first</p>
						<p class="mt-0.5 text-sm text-ink-500">Cash out unlocks once you own at least one farm.</p>
						<a
							href="/farm"
							class="pressable mt-2 inline-flex items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-xs font-semibold text-ink-600 hover:border-forest-400 hover:text-forest-700"
						>
							<Icon name="grid" size={13} stroke={1.8} />
							See tiers
						</a>
					</div>
				</div>
			{:else}
				{#if data.state.open.length > 0}
					<div class="mt-3 space-y-2">
						{#each data.state.open as order}
							{@const orderBank = bankByCode(order.bankCode)}
							<div class="recessed p-4">
								<p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-honey-600">
									<Icon name="clock" size={14} />
									<span class="num">{money(order.amount)}</span> ·
									{orderBank ? orderBank.label : 'Payout'} ·
									{order.status.toLowerCase()}
								</p>
								<p class="mt-1 text-xs text-ink-500">
									Requested <span class="num">{shortDateTime(order.createdAt)}</span>.
								</p>
								{#if order.status === 'REQUESTED'}
									<form method="POST" action="?/cancel" class="mt-3">
										<input type="hidden" name="id" value={order.id} />
										<button
											class="pressable inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-3.5 py-1.5 text-xs font-semibold text-ink-600 hover:border-coral-300 hover:text-coral-600"
											type="submit"
										>
											<Icon name="x" size={13} />
											Cancel request
										</button>
									</form>
								{/if}
							</div>
						{/each}
					</div>
				{/if}

				{#if earned < data.withdraw.min}
					<p class="recessed mt-3 px-4 py-3 text-sm text-ink-500">
						<span class="num font-semibold text-ink-800">{money(data.withdraw.min - earned)}</span> more earned
						to reach the minimum.
					</p>
				{:else if !data.state.canRequest}
					<p class="recessed mt-3 px-4 py-3 text-sm text-ink-500" role="note">{data.state.reason}</p>
				{:else}
					<form method="POST" action="?/withdraw" class="mt-4 space-y-4">
					<label class="block">
						<span class="mb-1.5 block text-sm font-medium text-ink-700">Amount</span>
						<div class="flex items-center gap-2 rounded-xl border border-line-strong bg-tray px-3.5 transition focus-within:border-forest-500 focus-within:ring-4 focus-within:ring-forest-500/15">
							<span class="num text-lg font-semibold text-ink-400">₱</span>
							<input
								name="amount"
								type="number"
								inputmode="numeric"
								min={data.withdraw.min}
								max={short}
								step="1"
								bind:value={amount}
								class="w-full bg-transparent py-3 text-lg font-semibold outline-none focus-visible:outline-none"
							/>
						</div>
					</label>

					<div class="flex flex-wrap gap-2">
						{#each [data.withdraw.min, 500, 1000, short] as preset}
							{#if preset >= data.withdraw.min && preset <= short}
								<button
									type="button"
									onclick={() => (amount = preset)}
									aria-pressed={amount === preset}
									class="pressable num rounded-full border px-3 py-1.5 text-xs font-semibold {amount === preset
										? 'border-forest-600 bg-forest-600 text-white'
										: 'border-line-strong bg-card text-ink-600 hover:border-forest-400'}"
								>
									{money(preset)}
								</button>
							{/if}
						{/each}
					</div>

					<!-- Destination dropdown: choose connected bank, see full account details -->
					<div>
						<span class="mb-1.5 block text-sm font-medium text-ink-700">Payout account</span>
						<input type="hidden" name="bank" value={chosenBank ?? ''} />
						{#if connectedBanks.length === 0}
							<button
								type="button"
								onclick={() => {
									editing = null;
								}}
								class="flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong bg-tray px-4 py-3 text-left text-sm"
							>
								<span class="font-semibold text-coral-600">No payout account connected</span>
								<span class="text-xs font-medium text-ink-500">Add one above</span>
							</button>
						{:else}
							<div class="relative">
								<button
									type="button"
									onclick={() => (dropdownOpen = !dropdownOpen)}
									aria-haspopup="listbox"
									aria-expanded={dropdownOpen}
									class="flex w-full items-center gap-3 rounded-xl border border-line-strong bg-tray px-3.5 py-2.5 text-left transition hover:border-forest-400 focus:border-forest-500 focus:ring-4 focus:ring-forest-500/15"
								>
									{#if chosenMeta}
										<span class="grid h-9 w-14 shrink-0 place-items-center overflow-hidden rounded-lg p-1 {chosenMeta.tileClass}">
											<img src={chosenMeta.icon} alt="{chosenMeta.label} logo" class="h-full w-full object-contain" />
										</span>
									{/if}
									<span class="min-w-0 flex-1">
										<span class="block text-sm font-bold text-ink-800">{chosenMeta?.label ?? 'Choose account'}</span>
										<span class="num block truncate text-xs text-ink-500">{chosenAccount?.accountNumber ?? ''}</span>
									</span>
									<span class="shrink-0 text-ink-400 transition {dropdownOpen ? 'rotate-180' : ''}">
										<Icon name="chevron-right" size={16} />
									</span>
								</button>

								{#if dropdownOpen}
									<ul
										role="listbox"
										class="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-line-strong bg-card shadow-lg"
									>
										{#each connectedBanks as bank}
											{@const acc = accountsByBank[bank.code]}
											<li>
												<button
													type="button"
													role="option"
													aria-selected={chosenBank === bank.code}
													onclick={() => selectBank(bank.code)}
													class="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-tray {chosenBank === bank.code
														? 'bg-forest-100/50'
														: ''}"
												>
													<span class="grid h-8 w-12 shrink-0 place-items-center overflow-hidden rounded-lg p-1 {bank.tileClass}">
														<img src={bank.icon} alt="{bank.label} logo" class="h-full w-full object-contain" />
													</span>
													<span class="min-w-0 flex-1">
														<span class="block text-sm font-semibold text-ink-800">{bank.label}</span>
														<span class="num block truncate text-xs text-ink-500">{acc?.accountNumber}</span>
													</span>
													{#if chosenBank === bank.code}
														<span class="shrink-0 text-forest-600"><Icon name="check" size={14} /></span>
													{/if}
												</button>
											</li>
										{/each}
									</ul>
								{/if}
							</div>
						{/if}
					</div>

					<!-- Full destination details for the selected account -->
					<div class="recessed space-y-2 px-4 py-3.5 text-sm">
						{#if chosenAccount && chosenMeta}
							<div class="flex items-center justify-between gap-3">
								<span class="text-ink-500">Bank</span>
								<span class="flex items-center gap-1.5 font-semibold text-ink-800">
									<span class="grid h-5 w-8 shrink-0 place-items-center overflow-hidden rounded p-0.5 {chosenMeta.tileClass}">
										<img src={chosenMeta.icon} alt="" class="h-full w-full object-contain" />
									</span>
									{chosenMeta.name}
								</span>
							</div>
							<div class="flex items-center justify-between gap-3">
								<span class="text-ink-500">Account number</span>
								<span class="num font-semibold text-ink-800">{chosenAccount.accountNumber}</span>
							</div>
							<div class="flex items-center justify-between gap-3">
								<span class="text-ink-500">Account name</span>
								<span class="font-semibold text-ink-800">{chosenAccount.accountName}</span>
							</div>
							<div class="flex items-center justify-between gap-3 border-t border-dashed border-line-strong pt-2">
								<span class="text-ink-500">Amount</span>
								<span class="num font-semibold text-ink-800">{money(amount || 0)}</span>
							</div>
						{:else}
							<div class="flex items-center justify-between gap-3">
								<span class="text-ink-500">Payout to</span>
								<span class="font-semibold text-coral-600">Add payout account above</span>
							</div>
						{/if}
					</div>

					<div class="recessed px-4 py-3.5 text-sm">
						<div class="flex justify-between text-ink-500">
							<span>Fee ({Number((data.withdraw.feeRate * 100).toFixed(2))}%{data.withdraw.feeFlat ? ` + ${money(data.withdraw.feeFlat)}` : ''})</span>
							<span class="num">−{money(fee)}</span>
						</div>
						<div class="mt-2 flex justify-between border-t border-dashed border-line-strong pt-2.5 font-semibold text-ink-900">
							<span>You receive</span>
							<span class="num text-base text-forest-600">{money(net)}</span>
						</div>
					</div>

					<button
						type="submit"
						disabled={!armable}
						class="pressable inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-forest-500 px-4 py-3.5 text-base font-bold text-white shadow-[0_14px_28px_-16px_rgba(10,168,142,0.8)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
					>
						<Icon name="arrow-up-right" size={17} />
						Cash out
					</button>
					<p class="text-center text-xs text-ink-400">
						{chosenMeta ? `Paid to ${chosenMeta.label}` : 'GCash, Maya, or GoTyme Bank'} — paid within one window. Earned stays farm money.
					</p>
				</form>
				{/if}
			{/if}
		</section>

		<!-- Payout rules -->
		<section class="enter panel p-5" style="--d:60ms">
			<h2 class="flex items-center gap-2 text-lg">
				<span class="grid h-8 w-8 place-items-center rounded-xl bg-honey-100 text-honey-600">
					<Icon name="shield" size={16} />
				</span>
				Payout rules
			</h2>
			<p class="mt-1.5 text-sm text-ink-500">Everything a cash-out has to clear before it is sent.</p>
			<ul class="mt-4 space-y-3 text-sm">
				<li class="flex items-start justify-between gap-3">
					<span class="text-ink-500">Minimum</span>
					<span class="num font-semibold text-ink-800">{money(data.withdraw.min)}</span>
				</li>
				<li class="flex items-start justify-between gap-3">
					<span class="text-ink-500">Maximum</span>
					<span class="num font-semibold text-ink-800">{money(data.withdraw.max)}</span>
				</li>
				<li class="flex items-start justify-between gap-3">
					<span class="text-ink-500">Fee</span>
					<span class="num font-semibold text-ink-800">{Number((data.withdraw.feeRate * 100).toFixed(2))}%{data.withdraw.feeFlat ? ` + ${money(data.withdraw.feeFlat)}` : ''}</span>
				</li>
				<li class="flex items-start justify-between gap-3">
					<span class="text-ink-500">Daily limit</span>
					<span class="font-semibold text-ink-800">{data.withdraw.dailyLimit} withdrawals per day</span>
				</li>
				<li class="flex items-start justify-between gap-3">
					<span class="text-ink-500">Hours</span>
					<span class="font-semibold text-ink-800">11am–11pm PH time</span>
				</li>
				<li class="flex items-start justify-between gap-3">
					<span class="text-ink-500">Requires</span>
					<span class="font-semibold text-ink-800">At least one farm</span>
				</li>
			</ul>
			<div class="mt-4 rounded-xl border border-line bg-tray p-3.5 text-xs leading-relaxed text-ink-500">
				Payouts are sent to GCash, Maya, or GoTyme Bank, after manual approval, usually inside one window. One account per bank — you can add or remove a destination whenever no payout is in progress.
			</div>
		</section>
	</div>

	<section class="enter panel overflow-hidden">
		<div class="flex items-center justify-between border-b border-line px-4 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="inbox" size={15} />
				</span>
				Payouts
			</h2>
			<span class="num rounded-full bg-tray px-2.5 py-0.5 text-xs font-semibold text-ink-500">{data.history.length}</span>
		</div>
		{#if data.history.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="payouts" size={48} class="shrink-0" />
				<p class="text-sm text-ink-500">No payouts yet. Your first one lands after a day of farming.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-line">
				{#each data.history as row}
					{@const rowBank = bankByCode(row.bankCode)}
					<li class="flex items-center justify-between gap-3 px-4 py-3.5">
						<div class="min-w-0">
							<p class="num flex items-center gap-1.5 text-sm font-medium">
								{money(row.amount)}
								<span class="text-ink-300">→</span>
								{#if rowBank}
									<span class="grid h-5 w-8 shrink-0 place-items-center overflow-hidden rounded p-0.5 {rowBank.tileClass}">
										<img src={rowBank.icon} alt="{rowBank.label} logo" class="h-full w-full object-contain" />
									</span>
									<span class="shrink-0 text-ink-600">{rowBank.label}</span>
								{/if}
								<span class="truncate text-ink-600">{redactPhone(row.destination)}</span>
							</p>
							<p class="num text-xs text-ink-400">
								{shortDate(row.createdAt)}
							</p>
						</div>
						<div class="shrink-0 text-right">
							<p class="text-sm font-semibold {statusTone[row.status] ?? 'text-ink-500'}">
								{row.status.toLowerCase()}
							</p>
							<p class="num text-xs text-ink-400">net {money(row.net)}</p>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="enter panel overflow-hidden">
		<div class="border-b border-line px-4 py-3.5">
			<h2 class="flex items-center gap-2 text-base">
				<span class="grid h-7 w-7 place-items-center rounded-lg bg-tray text-ink-500">
					<Icon name="chart" size={15} />
				</span>
				Activity
			</h2>
		</div>
		{#if data.ledger.length === 0}
			<div class="flex items-center gap-3 px-4 py-4">
				<EmptyArt scene="coins" size={48} class="shrink-0" />
				<p class="text-sm text-ink-500">Nothing yet. Every movement shows up here.</p>
			</div>
		{:else}
			<ul class="stagger divide-y divide-line">
				{#each data.ledger as row}
					<li class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
						<div class="min-w-0">
							<p class="truncate text-ink-700">{row.note ?? row.kind.toLowerCase()}</p>
							<p class="num text-xs text-ink-400">{shortDateTime(row.createdAt)}</p>
						</div>
						{#if row.amount !== 0}
							<span class="num shrink-0 font-semibold {row.amount >= 0 ? 'text-forest-600' : 'text-ink-500'}">
								{row.amount >= 0 ? '+' : ''}{money(row.amount)}
							</span>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
