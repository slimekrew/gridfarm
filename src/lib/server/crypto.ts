/**
 * Password hashing with WebCrypto PBKDF2-SHA256.
 *
 * Iteration count is deliberately modest: Workers bills CPU time per request and
 * PBKDF2 runs on the request path. Raise ITERATIONS on a paid plan — the stored
 * payload carries its own parameters, so old hashes keep verifying after a bump.
 */

const ITERATIONS = 25_000;
const KEY_BITS = 256;

function toHex(bytes: Uint8Array): string {
	let out = '';
	for (const b of bytes) out += b.toString(16).padStart(2, '0');
	return out;
}

function fromHex(hex: string): Uint8Array {
	const out = new Uint8Array(hex.length / 2);
	for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	return out;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
		'deriveBits'
	]);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
		key,
		KEY_BITS
	);
	return toHex(new Uint8Array(bits));
}

/** Returns `iterations:hash` so the parameters travel with the digest. */
export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const digest = await derive(password, salt, ITERATIONS);
	return { hash: `${ITERATIONS}:${digest}`, salt: toHex(salt) };
}

/** Constant-time comparison — never `===` on a secret. */
export async function verifyPassword(
	password: string,
	stored: string,
	saltHex: string
): Promise<boolean> {
	const [itersRaw, expected] = stored.split(':');
	const iterations = Number(itersRaw);
	if (!Number.isFinite(iterations) || !expected) return false;
	const actual = await derive(password, fromHex(saltHex), iterations);
	return timingSafeEqual(actual, expected);
}

export function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

export function randomToken(bytes = 32): string {
	return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** Normalises a PH mobile number to 09XXXXXXXXX, or null when it cannot be one. */
export function normalisePhone(raw: string): string | null {
	const digits = raw.replace(/[^\d]/g, '');
	if (digits.length === 12 && digits.startsWith('639')) return `0${digits.slice(2)}`;
	if (digits.length === 11 && digits.startsWith('09')) return digits;
	if (digits.length === 10 && digits.startsWith('9')) return `0${digits}`;
	return null;
}
