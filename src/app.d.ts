/// <reference types="@cloudflare/workers-types" />

declare global {
	namespace Cloudflare {
		interface Env {
			DB: D1Database;
			CRON_SECRET?: string;
			PUBLIC_APP_NAME?: string;
			PUBLIC_APP_URL?: string;
			PUBLIC_TURNSTILE_SITE_KEY?: string;
			TURNSTILE_SECRET?: string;
			TURNSTILE_HOSTNAMES?: string;
			RATE_LIMITER: RateLimit;
			AUTH_RATE_LIMITER: RateLimit;
			GKAS_API_KEY?: string;
			GKAS_RELAY_URL?: string;
			GKAS_RELAY_SECRET?: string;
			GKAS_WEBHOOK_URL?: string;
		}
	}

	namespace App {
		interface Locals {
			user: import('#lib/server/auth').SessionUser | null;
			account: import('#lib/server/auth').AccountSnapshot | null;
			/** Farm pay-ins settled by the automatic return-check during this request. */
			settledPayments: Array<{ orderId: string; tier: import('#lib/config').TierId }>;
		}
	}
}

export {};
