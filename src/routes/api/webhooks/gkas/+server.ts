import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db as getDb } from '#lib/server/bindings';
import { handleGkasWebhook } from '#lib/server/payments';

/** GKAS B2B Gateway webhook receiver. Signature is verified before any settlement. */
export const POST: RequestHandler = async ({ request }) => {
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
