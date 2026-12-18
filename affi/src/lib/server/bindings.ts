import { env } from 'cloudflare:workers';

export function db(): D1Database {
	return env.DB;
}

export function bindingsAvailable(): boolean {
	return Boolean(env?.DB);
}

export function appUrl(): string {
	return env.PUBLIC_APP_URL ?? 'https://earnvalley.xyz';
}
