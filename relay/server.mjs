#!/usr/bin/env node
/**
 * GKAS egress relay.
 *
 * Cloudflare Workers have no static outbound IP, and GKAS blocks unlisted
 * caller IPs. This small HTTP service runs on a host whose outbound IP is on
 * GKAS's whitelist and is exposed to the Worker through a Cloudflare Tunnel
 * (gkas-relay.earnvalley.xyz). It accepts only the four Gateway endpoints,
 * checks a shared bearer secret, and attaches the GKAS API key upstream.
 *
 * Env:
 *   GKAS_API_KEY      Bearer key issued by @gpme_bot
 *   RELAY_SECRET      Shared secret the Worker sends as Authorization: Bearer
 *   GKAS_BASE         Upstream base URL (default https://gpay.me/api/v1)
 *   PORT              Listen port (default 8788)
 */

import http from 'node:http';
import crypto from 'node:crypto';

const GKAS_API_KEY = process.env.GKAS_API_KEY ?? '';
const RELAY_SECRET = process.env.RELAY_SECRET ?? '';
const GKAS_BASE = (process.env.GKAS_BASE ?? 'https://gpay.me/api/v1').replace(/\/+$/, '');
const PORT = Number(process.env.PORT ?? 8788);
const MAX_BODY = 64 * 1024;

if (!GKAS_API_KEY || !RELAY_SECRET) {
	console.error('gkas-relay: GKAS_API_KEY and RELAY_SECRET are required');
	process.exit(1);
}

const ROUTES = [
	{ method: 'POST', pattern: /^\/pay\/order$/ },
	{ method: 'POST', pattern: /^\/proxy\/order$/ },
	{ method: 'GET', pattern: /^\/order$/ },
	{ method: 'GET', pattern: /^\/balance$/ }
];

function json(res, status, body) {
	const text = JSON.stringify(body);
	res.writeHead(status, {
		'Content-Type': 'application/json; charset=utf-8',
		'Content-Length': Buffer.byteLength(text),
		'Cache-Control': 'no-store'
	});
	res.end(text);
}

function safeEqual(a, b) {
	const ab = Buffer.from(a);
	const bb = Buffer.from(b);
	if (ab.length !== bb.length) return false;
	return crypto.timingSafeEqual(ab, bb);
}

function readBody(req) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;
		req.on('data', (chunk) => {
			size += chunk.length;
			if (size > MAX_BODY) {
				reject(new Error('body too large'));
				req.destroy();
				return;
			}
			chunks.push(chunk);
		});
		req.on('end', () => resolve(Buffer.concat(chunks)));
		req.on('error', reject);
	});
}

const server = http.createServer(async (req, res) => {
	const started = Date.now();
	const url = new URL(req.url ?? '/', 'http://127.0.0.1');
	const path = url.pathname;

	if (path === '/health') {
		json(res, 200, { ok: true });
		return;
	}

	const auth = req.headers.authorization ?? '';
	const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
	if (!token || !safeEqual(token, RELAY_SECRET)) {
		console.warn(`relay 401 ${req.method} ${path}`);
		json(res, 401, { success: false, code: 'RELAY_UNAUTHORIZED', message: 'Unauthorized' });
		return;
	}

	const route = ROUTES.find((r) => r.method === req.method && r.pattern.test(path));
	if (!route) {
		json(res, 404, { success: false, code: 'RELAY_NOT_FOUND', message: 'Not found' });
		return;
	}

	let body;
	if (req.method === 'POST') {
		try {
			body = await readBody(req);
		} catch {
			json(res, 413, { success: false, code: 'RELAY_BODY_TOO_LARGE', message: 'Body too large' });
			return;
		}
	}

	const headers = {
		Authorization: `Bearer ${GKAS_API_KEY}`,
		Accept: 'application/json'
	};
	if (req.method === 'POST') headers['Content-Type'] = 'application/json';
	const idem = req.headers['idempotency-key'];
	if (typeof idem === 'string' && idem.length > 0) headers['Idempotency-Key'] = idem.slice(0, 128);

	try {
		const upstream = await fetch(`${GKAS_BASE}${path}${url.search}`, {
			method: req.method,
			headers,
			body,
			signal: AbortSignal.timeout(20_000)
		});
		const text = await upstream.text();
		const ms = Date.now() - started;
		console.log(`relay ${req.method} ${path} -> ${upstream.status} ${ms}ms`);
		res.writeHead(upstream.status, {
			'Content-Type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
			'Cache-Control': 'no-store'
		});
		res.end(text);
	} catch (err) {
		console.error(`relay 502 ${req.method} ${path}: ${err instanceof Error ? err.message : String(err)}`);
		json(res, 502, { success: false, code: 'RELAY_UPSTREAM_ERROR', message: 'Gateway unavailable' });
	}
});

server.listen(PORT, '127.0.0.1', () => {
	console.log(`gkas-relay listening on 127.0.0.1:${PORT}`);
});
