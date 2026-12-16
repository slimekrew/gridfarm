/**
 * Canonical Turnstile siteverify. Fails closed on missing config, network
 * failure, non-2xx responses, or any mismatch between token, action, and host.
 */

export interface TurnstileVerifyConfig {
	secret: string;
	hostnames: string[];
}

export type TurnstileResult = { ok: true } | { ok: false; error: string };

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstile(
	token: FormDataEntryValue | null,
	action: string,
	remoteip: string,
	config: TurnstileVerifyConfig
): Promise<TurnstileResult> {
	const fail: TurnstileResult = { ok: false, error: 'Human verification failed. Please try again.' };

	if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return fail;
	if (!config.secret || config.hostnames.length === 0) return fail;

	let response: Response;
	try {
		response = await fetch(VERIFY_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			signal: AbortSignal.timeout(10_000),
			body: new URLSearchParams({
				secret: config.secret,
				response: token,
				remoteip
			})
		});
	} catch (error) {
		console.error('turnstile siteverify fetch failed', error instanceof Error ? error.message : String(error));
		return fail;
	}
	if (!response.ok) {
		console.error('turnstile siteverify non-2xx', response.status);
		return fail;
	}

	let result: {
		success?: boolean;
		action?: string;
		hostname?: string;
		'error-codes'?: string[];
	};
	try {
		result = await response.json();
	} catch {
		return fail;
	}

	if (
		result.success !== true ||
		result.action !== action ||
		typeof result.hostname !== 'string' ||
		!config.hostnames.includes(result.hostname.toLowerCase())
	) {
		console.error('turnstile siteverify rejected', {
			success: result.success,
			action: result.action,
			expectedAction: action,
			hostname: result.hostname,
			codes: result['error-codes']
		});
		return fail;
	}

	return { ok: true };
}
