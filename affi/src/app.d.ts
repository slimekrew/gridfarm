/// <reference types="@cloudflare/workers-types" />

declare global {
	namespace Cloudflare {
		interface Env {
			DB: D1Database;
			PUBLIC_APP_NAME?: string;
			PUBLIC_APP_URL?: string;
		}
	}

	namespace App {
		interface Locals {
			affiliate: import('#lib/affiliates').AffiliateSession | null;
		}
	}
}

export {};
