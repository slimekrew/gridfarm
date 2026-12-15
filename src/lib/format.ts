const peso = new Intl.NumberFormat('en-PH', {
	style: 'currency',
	currency: 'PHP',
	maximumFractionDigits: 0
});

/** Whole-peso display. All money in this app is integer pesos. */
export function money(value: number): string {
	return peso.format(Math.round(value));
}

export function plain(value: number): string {
	return new Intl.NumberFormat('en-PH').format(Math.round(value));
}

export function shortDate(ms: number | string | null | undefined): string {
	if (!ms) return '—';
	const d = typeof ms === 'string' ? new Date(ms) : new Date(ms);
	if (Number.isNaN(d.getTime())) return '—';
	return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function shortDateTime(ms: number | null | undefined): string {
	if (!ms) return '—';
	return new Date(ms).toLocaleString('en-PH', {
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

/** YYYY-MM-DD in Asia/Manila, the settlement timezone. */
export function dayKey(date: Date = new Date()): string {
	const fmt = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Asia/Manila',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	});
	return fmt.format(date);
}

export function daysBetween(a: string, b: string): number {
	const start = Date.parse(`${a}T00:00:00+08:00`);
	const end = Date.parse(`${b}T00:00:00+08:00`);
	if (Number.isNaN(start) || Number.isNaN(end)) return 0;
	return Math.round((end - start) / 86_400_000);
}

export function addDays(day: string, n: number): string {
	const d = new Date(`${day}T00:00:00+08:00`);
	d.setUTCDate(d.getUTCDate() + n);
	return dayKey(d);
}

export function hoursSince(ms: number): number {
	return (Date.now() - ms) / 3_600_000;
}

export function hoursUntilNextWindow(): number {
	// Payout windows are 09:00 and 21:00 Asia/Manila.
	const now = new Date();
	const manila = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Manila' }));
	const hours = manila.getHours();
	const target = hours < 9 ? 9 : hours < 21 ? 21 : 33;
	return target - hours - manila.getMinutes() / 60;
}

/**
 * Compact "time until" for a future timestamp: `23h 41m`, `04m 12s`, `now`.
 * Used for the per-farm 24h payout clock, so it counts in hours and minutes
 * rather than in calendar days.
 */
export function countdown(target: number | null | undefined, from: number = Date.now()): string {
	if (!target) return '—';
	const ms = target - from;
	if (ms <= 0) return 'now';
	const totalMinutes = Math.floor(ms / 60_000);
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	if (hours >= 48) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
	if (hours >= 1) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
	return `${Math.max(1, minutes)}m`;
}

/** Client-side ticking clock label. Same shape as `countdown`, resolved at call time. */
export function clock(target: number | null | undefined): string {
	return countdown(target, Date.now());
}
