/// <reference types="@cloudflare/workers-types" />

declare global {
	namespace Cloudflare {
		interface Env {
			DB: D1Database;
			CRON_SECRET?: string;
			PUBLIC_APP_NAME?: string;
			PUBLIC_APP_URL?: string;
			PUBLIC_ADMIN_URL?: string;
		}
	}

	namespace App {
		interface Locals {
			user: import('#lib/server/auth').SessionUser | null;
			account: import('#lib/server/auth').AccountSnapshot | null;
		}
	}
}

export {};
