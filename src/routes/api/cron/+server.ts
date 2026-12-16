import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { runDailyTick } from '#lib/server/engine';
import { reconcileStaleOrders } from '#lib/server/payments';
import { cronSecret, db as getDb } from '#lib/server/bindings';

/**
 * Daily tick over HTTP.
 *
 * The adapter-generated Worker only exports `fetch`, so a Cron Trigger has no
 * `scheduled` handler to land on. Point an external scheduler (Cloudflare
 * Workflows, GitHub Actions, cron-job.org) at this endpoint once a day and send
 * the shared secret in `x-cron-secret`.
 *
 * Replays are safe: `runDailyTick` claims the day key before doing any work.
 *
 * The request MUST send `Content-Type: application/json`. SvelteKit's CSRF guard
 * rejects non-GET requests that arrive with a form content type and no matching
 * Origin header, so a bare `curl -X POST` with no body is refused with 403
 * before this handler runs. Sending JSON — even an empty `{}` — skips that guard.
 *
 *   curl -X POST https://<worker>/api/cron \
 *     -H 'Content-Type: application/json' \
 *     -H "x-cron-secret: $CRON_SECRET" \
 *     -d '{}'
 */
export const POST: RequestHandler = async ({ request, url }) => {
	const db = getDb();
	const expected = cronSecret();

	const supplied = request.headers.get('x-cron-secret') ?? url.searchParams.get('key') ?? '';
	if (!expected || supplied !== expected) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	const summary = await runDailyTick(db);
	let payments: { checked: number; settled: number } = { checked: 0, settled: 0 };
	try {
		const swept = await reconcileStaleOrders(db, 50);
		payments = { checked: swept.checked, settled: swept.settled.length };
	} catch {
		// Payment reconciliation is best-effort; the daily tick already committed.
	}
	return json({ ...summary, payments });
};

export const GET: RequestHandler = async () => {
	return new Response(JSON.stringify({ error: 'method not allowed' }), {
		status: 405,
		headers: { 'Content-Type': 'application/json', Allow: 'POST' }
	});
};
