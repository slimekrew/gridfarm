import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db as getDb } from '#lib/server/bindings';
import { handleGkasWebhook } from '#lib/server/payments';
import { checkRateLimit } from '#lib/server/ratelimit';

/** GKAS B2B Gateway webhook receiver. Signature is verified before any settlement. */
export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	// This route is exempt from the global page limits; gate it here so an
	// unauthenticated caller cannot hammer the relay or the database.
	const limit = await checkRateLimit(getDb(), `webhook:ip:${getClientAddress()}`, 120, 60_000);
	if (!limit.allowed) {
		return json({ success: false, code: 'RATE_LIMITED' }, { status: 429 });
	}
	const db = getDb();
	const rawBody = await request.text();
	if (rawBody.length > 64 * 1024) {
		return json({ success: false, code: 'BODY_TOO_LARGE' }, { status: 413 });
	}

	const headers: Record<string, string> = {};
	for (const key of ['content-type', 'user-agent', 'x-gkas-signature', 'cf-connecting-ip']) {
		const val = request.headers.get(key);
		if (val) headers[key] = val;
	}

	try {
		const outcome = await handleGkasWebhook(db, rawBody, headers);
		return json(outcome.body, { status: outcome.status });
	} catch {
		return json({ success: false, code: 'WEBHOOK_ERROR' }, { status: 500 });
	}
};

export const GET: RequestHandler = () => json({ error: 'method not allowed' }, { status: 405 });
