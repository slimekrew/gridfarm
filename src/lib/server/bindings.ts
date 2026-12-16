import { env } from 'cloudflare:workers';

/**
 * Bindings come from the `cloudflare:workers` virtual module rather than
 * `event.platform`. The adapter initialises SvelteKit with that env, and the
 * module is resolved by the Cloudflare Vite plugin in dev and by workerd in
 * production — so this works in both without platform plumbing in every route.
 *
 * Types are declared by augmenting `Cloudflare.Env` in `src/app.d.ts`.
 */
export function db(): D1Database {
	return env.DB;
}

export function bindingsAvailable(): boolean {
	return Boolean(env?.DB);
}

export function cronSecret(): string {
	return env.CRON_SECRET ?? '';
}

export function appUrl(): string {
	return env.PUBLIC_APP_URL ?? 'https://earnvalley.xyz';
}

export function turnstileSiteKey(): string {
	return env.PUBLIC_TURNSTILE_SITE_KEY ?? '';
}

export function turnstileSecret(): string {
	return env.TURNSTILE_SECRET ?? '';
}

export function turnstileHostnames(): string[] {
	return (env.TURNSTILE_HOSTNAMES ?? 'earnvalley.xyz,www.earnvalley.xyz,gridfarm.kenstaana503.workers.dev')
		.split(',')
		.map((h) => h.trim().toLowerCase())
		.filter(Boolean);
}
