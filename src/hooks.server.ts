import type { Handle } from '@sveltejs/kit/hooks';
import { sequence } from '@sveltejs/kit/hooks';
import { env, waitUntil } from 'cloudflare:workers';
import { arcisHandle } from '@arcis/node/sveltekit';
import { resolveSession, touchActiveDay, destroySession, SESSION_COOKIE } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';
import { reconcileUserOrders } from '#lib/server/payments';
import { dayKey } from '#lib/format';

/** Isolate-local throttle: at most one background return-check per user per window. */
const RECONCILE_WINDOW_MS = 30_000;
const lastReconcileAt = new Map<string, number>();

const CSP = [
	"default-src 'self'",
	"script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: https:",
	"font-src 'self'",
	"connect-src 'self' https://challenges.cloudflare.com",
	"frame-src https://challenges.cloudflare.com",
	"worker-src 'self' blob:",
	"manifest-src 'self'",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'"
].join('; ');

const STATIC_FILE = /\.(?:svg|png|webp|jpg|jpeg|gif|ico|woff2?|css|js|map|txt|webmanifest|xml)$/i;

/** Assets and the secret-guarded cron endpoint bypass page-level bot/rate checks. */
function isExemptPath(pathname: string): boolean {
	return (
		pathname === '/api/cron' ||
		pathname === '/api/webhooks/gkas' ||
		pathname.startsWith('/_app/') ||
		pathname.startsWith('/fonts/') ||
		pathname.startsWith('/illustrations/') ||
		STATIC_FILE.test(pathname)
	);
}

const arcis = arcisHandle({
	headers: {
		contentSecurityPolicy: CSP,
		// Turnstile loads a cross-origin script and iframe; COEP would block them.
		crossOriginEmbedderPolicy: false,
		// Keep static asset caching under Workers' control instead of no-store everywhere.
		cacheControl: false
	},
	rateLimit: {
		max: 120,
		windowMs: 60_000,
		skip: (request) => isExemptPath(new URL(request.url).pathname)
	},
	bot: {
		allow: ['SEARCH_ENGINE', 'SOCIAL', 'MONITORING'],
		deny: ['AUTOMATED', 'SCRAPER', 'SECURITY_SCANNER', 'AI_CRAWLER'],
		defaultAction: 'allow',
		message: 'Automated access is not allowed.'
	}
});

const arcisWithSkip: Handle = async ({ event, resolve }) => {
	if (isExemptPath(event.url.pathname)) return resolve(event);
	return (arcis as unknown as Handle)({ event, resolve });
};

/** Distributed edge limiter; in-memory Arcis limiter alone is per-isolate. */
const edgeRateLimit: Handle = async ({ event, resolve }) => {
	if (isExemptPath(event.url.pathname)) return resolve(event);
	if (bindingsAvailable() && env.RATE_LIMITER) {
		const outcome = await env.RATE_LIMITER.limit({ key: `all:${event.getClientAddress()}` });
		if (!outcome.success) {
			return new Response(JSON.stringify({ error: 'Too many requests. Please slow down.' }), {
				status: 429,
				headers: {
					'Content-Type': 'application/json',
					'Retry-After': '60'
				}
			});
		}
	}
	return resolve(event);
};

const authHandle: Handle = async ({ event, resolve }) => {
	if (!bindingsAvailable()) {
		// Local `vite preview` runs without bindings. Fail loudly rather than
		// serving a half-dead app that silently loses money.
		event.locals.user = null;
		event.locals.account = null;
		event.locals.settledPayments = [];
		return resolve(event);
	}

	const db = getDb();
	const sessionId = event.cookies.get(SESSION_COOKIE);
	const user = await resolveSession(db, sessionId);

	event.locals.settledPayments = [];
	if (user) {
		// Only write when the day actually changes; `resolveSession` already carries
		// last_active_day so most navigations skip a D1 write entirely.
		if (user.lastActiveDay !== dayKey()) await touchActiveDay(db, user);
		event.locals.user = user;

		// Return-check runs in the background so a slow GKAS relay can never hold
		// up page rendering. The manual "I've paid — check payment" button and the
		// cron sweep are the synchronous paths that refresh the UI.
		const isPageRequest =
			event.request.method === 'GET' &&
			!event.url.pathname.startsWith('/api/') &&
			!isExemptPath(event.url.pathname);
		if (isPageRequest) {
			const now = Date.now();
			const last = lastReconcileAt.get(user.id) ?? 0;
			if (now - last >= RECONCILE_WINDOW_MS) {
				if (lastReconcileAt.size > 500) lastReconcileAt.clear();
				lastReconcileAt.set(user.id, now);
				waitUntil(
					reconcileUserOrders(db, user.id, { minIntervalMs: 20_000, limit: 1 }).catch(() => {
						// Best-effort; failures leave the order pending for the next check.
					})
				);
			}
		}
	} else {
		event.locals.user = null;
		if (sessionId) {
			// Stale cookie from an expired or revoked session.
			await destroySession(db, sessionId);
			event.cookies.delete(SESSION_COOKIE, { path: '/' });
		}
	}

	return resolve(event, {
		transformPageChunk: ({ html }) => html
	});
};

export const handle: Handle = sequence(edgeRateLimit, arcisWithSkip, authHandle);
