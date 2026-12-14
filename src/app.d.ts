/// <reference types="@cloudflare/workers-types" />

declare global {
	namespace App {
		interface Locals {
			user: import('#lib/server/auth').SessionUser | null;
			account: import('#lib/server/auth').AccountSnapshot | null;
		}
		interface Platform {
			env: {
				DB: D1Database;
				CRON_SECRET?: string;
			};
			ctx: ExecutionContext;
			caches: CacheStorage;
		}
	}
}

export {};
