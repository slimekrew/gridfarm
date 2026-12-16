import type { DB } from './db';
import { first, run } from './db';

export interface RateLimitDecision {
	allowed: boolean;
	retryAfter: number;
}

/**
 * Atomic fixed-window counter in D1. The UPSERT resets or increments in one
 * statement, so concurrent requests cannot both observe a stale count.
 */
export async function checkRateLimit(
	db: DB,
	key: string,
	limit: number,
	windowMs: number
): Promise<RateLimitDecision> {
	const now = Date.now();
	const resetAt = now + windowMs;
	const row = await first<{ count: number; reset_at: number }>(
		db,
		`INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
		 ON CONFLICT(key) DO UPDATE SET
			count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
			reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END
		 RETURNING count, reset_at`,
		key,
		resetAt,
		now,
		now,
		resetAt
	);
	if (!row) return { allowed: false, retryAfter: 60 };

	if (row.count > limit) {
		return { allowed: false, retryAfter: Math.max(1, Math.ceil((row.reset_at - now) / 1000)) };
	}

	// Opportunistic cleanup; expired rows are dead weight and cheap to sweep.
	if (Math.random() < 0.01) {
		await run(db, 'DELETE FROM rate_limits WHERE reset_at < ?', now - 3_600_000);
	}

	return { allowed: true, retryAfter: 0 };
}

/** Rate-limit response copy shared by login/register actions. */
export function rateLimitMessage(retryAfter: number): string {
	const mins = Math.ceil(retryAfter / 60);
	if (retryAfter <= 60) return 'Too many attempts. Please wait a minute and try again.';
	return `Too many attempts. Try again in about ${mins} minutes.`;
}
