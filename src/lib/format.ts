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

/** Masks an email for public lists: `user****6@gmail.com`. */
export function redactEmail(email: string): string {
	const at = email.lastIndexOf('@');
	if (at <= 0) return email;
	const local = email.slice(0, at);
	const domain = email.slice(at);
	if (local.length <= 1) return `${local}****${domain}`;
	const head = local.slice(0, Math.min(4, local.length - 1));
	return `${head}****${local.slice(-1)}${domain}`;
}

/** Masks a payout number for display: `0917****567`. */
export function redactPhone(phone: string): string {
	const digits = phone.replace(/\D/g, '');
	if (digits.length <= 4) return '****';
	const head = digits.slice(0, Math.min(4, digits.length - 3));
	return `${head}****${digits.slice(-3)}`;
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

const PH_OFFSET_MS = 8 * 3_600_000;

/** Hour of day (0–23) in Asia/Manila. */
export function manilaHour(now: number = Date.now()): number {
	return new Date(now + PH_OFFSET_MS).getUTCHours();
}

/** UTC millisecond bounds [start, end) of the current Asia/Manila calendar day. */
export function manilaDayBounds(now: number = Date.now()): { start: number; end: number } {
	const dayMs = 86_400_000;
	const shifted = now + PH_OFFSET_MS;
	const startShifted = Math.floor(shifted / dayMs) * dayMs;
	return {
		start: startShifted - PH_OFFSET_MS,
		end: startShifted + dayMs - PH_OFFSET_MS
	};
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
	const totalSeconds = Math.floor(ms / 1000);
	const days = Math.floor(totalSeconds / 86_400);
	const hours = Math.floor((totalSeconds % 86_400) / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	const ss = String(seconds).padStart(2, '0');
	if (days >= 2) return `${days}d ${hours}h`;
	if (days === 1) return `1d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
	if (hours >= 1) return `${hours}h ${String(minutes).padStart(2, '0')}m ${ss}s`;
	return `${Math.max(0, minutes)}m ${ss}s`;
}

/** Client-side ticking clock label. Same shape as `countdown`, resolved at call time. */
export function clock(target: number | null | undefined): string {
	return countdown(target, Date.now());
}
