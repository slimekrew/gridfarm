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
