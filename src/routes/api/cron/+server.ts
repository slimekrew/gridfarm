import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { runDailyTick } from '#lib/server/engine';

/**
 * Daily tick over HTTP.
 *
 * The adapter-generated Worker only exports `fetch`, so a Cron Trigger has no
 * `scheduled` handler to land on. Point an external scheduler (Cloudflare
 * Workflows, GitHub Actions, cron-job.org) at this endpoint once a day and send
 * the shared secret in `x-cron-secret`.
 *
 * Replays are safe: `runDailyTick` claims the day key before doing any work.
 */
export const POST: RequestHandler = async ({ request, platform, url }) => {
	const db = platform!.env.DB;
	const expected = platform!.env.CRON_SECRET ?? '';

	const supplied = request.headers.get('x-cron-secret') ?? url.searchParams.get('key') ?? '';
	if (!expected || supplied !== expected) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	const force = url.searchParams.get('force') === '1';
	const summary = await runDailyTick(db, force);
	return json(summary);
};

export const GET: RequestHandler = async ({ platform }) => {
	return json({ ok: true, ready: Boolean(platform?.env?.DB) });
};
