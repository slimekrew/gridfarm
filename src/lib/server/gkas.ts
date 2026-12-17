/**
 * GKAS B2B Gateway client.
 *
 * Outbound calls go through the egress relay (`relay/server.mjs`, exposed at
 * GKAS_RELAY_URL) because Cloudflare Workers have no static outbound IP and
 * GKAS blocks unlisted caller IPs. The Worker holds the relay bearer secret
 * plus the GKAS API key (used locally to verify webhook signatures).
 *
 * Every response from GKAS uses `{ success, data }` or
 * `{ success: false, code, message }`.
 */

import { env } from 'cloudflare:workers';
import { timingSafeEqual } from './crypto';
import type { BankCode } from '#lib/banks';

export interface GkasEnvelope<T> {
	success: boolean;
	data?: T;
	code?: string;
	message?: string;
}

export type GkasResult<T> =
	| { ok: true; status: number; data: T }
	| { ok: false; status: number; code: string; message: string };

export interface GkasPayInResponse {
	orderNo: string;
	tradeNo?: string;
	amount?: number;
	netAmount?: number;
	merchantFee?: number;
	paymentUrl: string;
	status?: string;
}

export interface GkasOrder {
	orderNo: string;
	tradeNo?: string;
	type?: string;
	channel?: string;
	status: string;
	grossAmount: number;
	merchantFee?: number;
	netAmount?: number;
	destinationAccount?: string;
	destinationName?: string;
	createdAt?: string;
	updatedAt?: string;
}

export interface GkasBalance {
	merchantId: string;
	businessName: string;
	balance: number;
	pendingBalance: number;
	totalDeposited: number;
	totalWithdrawn: number;
	currency: string;
}

export function gkasApiKey(): string {
	return env.GKAS_API_KEY ?? '';
}

export function gkasRelayUrl(): string {
	return (env.GKAS_RELAY_URL ?? '').replace(/\/+$/, '');
}

export function gkasRelaySecret(): string {
	return env.GKAS_RELAY_SECRET ?? '';
}

export function gkasWebhookUrl(): string {
	const custom = env.GKAS_WEBHOOK_URL;
	if (custom) return custom;
	const base = (env.PUBLIC_APP_URL ?? 'https://earnvalley.xyz').replace(/\/+$/, '');
	return `${base}/api/webhooks/gkas`;
}

export function gkasConfigured(): boolean {
	return Boolean(gkasRelayUrl() && gkasRelaySecret() && gkasApiKey());
}

interface RelayOptions {
	method: 'GET' | 'POST';
	path: string;
	body?: unknown;
	idempotencyKey?: string;
}

async function relay<T>(opts: RelayOptions): Promise<GkasResult<T>> {
	const url = gkasRelayUrl();
	const secret = gkasRelaySecret();
	if (!url || !secret) {
		return { ok: false, status: 503, code: 'GKAS_NOT_CONFIGURED', message: 'Payment gateway is not configured.' };
	}

	const headers: Record<string, string> = {
		Authorization: `Bearer ${secret}`,
		Accept: 'application/json'
	};
	if (opts.method === 'POST') headers['Content-Type'] = 'application/json';
	if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;

	let res: Response;
	try {
		res = await fetch(`${url}${opts.path}`, {
			method: opts.method,
			headers,
			body: opts.method === 'POST' ? JSON.stringify(opts.body ?? {}) : undefined,
			signal: AbortSignal.timeout(25_000)
		});
	} catch {
		return { ok: false, status: 502, code: 'RELAY_UNAVAILABLE', message: 'Payment gateway is unreachable.' };
	}

	let json: GkasEnvelope<T> | null = null;
	try {
		json = (await res.json()) as GkasEnvelope<T>;
	} catch {
		json = null;
	}

	if (res.ok && json?.success && json.data !== undefined) {
		return { ok: true, status: res.status, data: json.data };
	}
	return {
		ok: false,
		status: res.status,
		code: json?.code ?? 'GATEWAY_ERROR',
		message: json?.message ?? 'Payment gateway returned an unexpected response.'
	};
}

export function createPayIn(input: {
	amount: number;
	channel: string;
	notifyUrl: string;
	idempotencyKey: string;
}): Promise<GkasResult<GkasPayInResponse>> {
	return relay<GkasPayInResponse>({
		method: 'POST',
		path: '/pay/order',
		body: { amount: input.amount, channel: input.channel, notifyUrl: input.notifyUrl },
		idempotencyKey: input.idempotencyKey
	});
}

export function createPayOut(input: {
	amount: number;
	bankNumber: string;
	realname: string;
	bankCode: BankCode;
	notifyUrl: string;
	idempotencyKey: string;
}): Promise<GkasResult<{ orderNo: string; tradeNo?: string; status?: string }>> {
	return relay<{ orderNo: string; tradeNo?: string; status?: string }>({
		method: 'POST',
		path: '/proxy/order',
		body: {
			amount: input.amount,
			bankNumber: input.bankNumber,
			realname: input.realname,
			bankCode: input.bankCode,
			notifyUrl: input.notifyUrl
		},
		idempotencyKey: input.idempotencyKey
	});
}

export function getOrder(orderNo: string): Promise<GkasResult<GkasOrder>> {
	return relay<GkasOrder>({ method: 'GET', path: `/order?orderNo=${encodeURIComponent(orderNo)}` });
}

export function getBalance(): Promise<GkasResult<GkasBalance>> {
	return relay<GkasBalance>({ method: 'GET', path: '/balance' });
}

async function hmacHex(message: string, secret: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
	let hex = '';
	const bytes = new Uint8Array(sig);
	for (const b of bytes) hex += b.toString(16).padStart(2, '0');
	return hex;
}

/**
 * Verifies `X-GKAS-Signature: sha256=<hex>` = HMAC-SHA256(rawBody, API_KEY).
 * Fails closed when the key or header is missing/malformed.
 */
export async function verifyGkasSignature(rawBody: string, header: string | null): Promise<boolean> {
	const key = gkasApiKey();
	if (!key || !header) return false;
	const expected = `sha256=${await hmacHex(rawBody, key)}`;
	const actual = header.trim().toLowerCase();
	return timingSafeEqual(expected, actual);
}

/** User-facing message for a gateway failure code. */
export function gkasErrorMessage(code: string, fallback?: string): string {
	switch (code) {
		case 'INVALID_REALNAME':
			return fallback ?? 'Account name is invalid. Use the real full name on the payout account.';
		case 'INVALID_BANK_CODE':
			return fallback ?? 'This payout destination is not supported by the gateway.';
		case 'INVALID_BANK_NUMBER':
			return fallback ?? 'The payout account number is invalid for the selected bank.';
		case 'INSUFFICIENT_BALANCE':
			return 'The payout wallet has insufficient balance for this payout. Try again later or send manually.';
		case 'SAFETY_LOCK':
			return 'The payout wallet is temporarily locked by GKAS. Try again later or send manually.';
		case 'IP_NOT_WHITELISTED':
			return 'Payment gateway rejected this server IP. Check the GKAS IP whitelist.';
		case 'INVALID_AMOUNT':
			return fallback ?? 'Amount is outside the allowed range.';
		case 'MISSING_BANK_NUMBER':
			return 'Add a valid payout account number first.';
		case 'ORDER_NOT_FOUND':
			return 'Payment order was not found at the gateway.';
		case 'RELAY_UNAVAILABLE':
		case 'RELAY_UPSTREAM_ERROR':
		case 'GATEWAY_ERROR':
			return 'Payment gateway is unavailable right now. Try again.';
		default:
			return fallback ?? 'Payment gateway request failed. Try again.';
	}
}
