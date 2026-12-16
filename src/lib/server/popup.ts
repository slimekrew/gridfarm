/**
 * Dashboard popup settings stored in the single-row `site_popup` table.
 *
 * Shared between the main app (read-only render) and the admin worker (edit).
 * Text fields are plain text and rendered escaped; links are restricted to
 * same-site paths so an admin edit can never inject a script or off-site URL.
 */

import type { DB } from './db';
import { first, run } from './db';
import { POPUP_LIMITS, type PopupInput, type PopupSettings } from '#lib/popup';

export type { PopupInput, PopupSettings };
export { POPUP_LIMITS };

export type PopupResult = { ok: true; data: PopupSettings } | { ok: false; error: string };

export const DEFAULT_POPUP: PopupSettings = {
	enabled: true,
	title: 'Welcome to EarnValley',
	body: 'Plant a farm, watch it grow, and cash out your earnings every other day. Start with a Sprout farm for just ₱200 and earn ₱50 a day.',
	ctaLabel: 'Start farming',
	ctaHref: '/farm',
	updatedAt: 0
};

function cleanText(value: unknown, max: number, multiline = false): string {
	const raw = typeof value === 'string' ? value : '';
	const noTags = raw.replace(/<[^>]*>/g, ' ').replace(/[<>]/g, '');
	const noControls = noTags.replace(
		multiline ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g,
		' '
	);
	const normalised = noControls.replace(/\r\n?/g, '\n');
	const collapsed = multiline
		? normalised.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
		: normalised.replace(/\s+/g, ' ');
	return collapsed.trim().slice(0, max).trim();
}

function cleanHref(value: unknown): string | null {
	const raw = typeof value === 'string' ? value.trim() : '';
	if (!raw || raw.length > POPUP_LIMITS.ctaHref) return null;
	// Same-site path only: leading slash, no protocol-relative or traversal tricks.
	if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null;
	if (!/^\/[A-Za-z0-9/_\-.?=&%#]*$/.test(raw)) return null;
	return raw;
}

export function sanitizePopupInput(raw: Record<string, unknown>): { ok: true; data: PopupInput } | { ok: false; error: string } {
	const title = cleanText(raw.title, POPUP_LIMITS.title);
	const body = cleanText(raw.body, POPUP_LIMITS.body, true);
	const ctaLabel = cleanText(raw.ctaLabel, POPUP_LIMITS.ctaLabel);
	const ctaHref = cleanHref(raw.ctaHref);
	const enabled = raw.enabled === true || raw.enabled === 'on' || raw.enabled === '1' || raw.enabled === 1;

	if (!title) return { ok: false, error: 'Add a popup title.' };
	if (!body) return { ok: false, error: 'Add popup message text.' };
	if (!ctaLabel) return { ok: false, error: 'Add a button label.' };
	if (!ctaHref) return { ok: false, error: 'Button link must be a same-site path such as /farm.' };

	return { ok: true, data: { enabled, title, body, ctaLabel, ctaHref } };
}

export async function getPopup(db: DB): Promise<PopupSettings> {
	try {
		const row = await first<{
			enabled: number;
			title: string;
			body: string;
			cta_label: string;
			cta_href: string;
			updated_at: number;
		}>(db, 'SELECT enabled, title, body, cta_label, cta_href, updated_at FROM site_popup WHERE id = 1');
		if (!row) return DEFAULT_POPUP;

		const clean = sanitizePopupInput({
			enabled: row.enabled === 1,
			title: row.title,
			body: row.body,
			ctaLabel: row.cta_label,
			ctaHref: row.cta_href
		});
		if (!clean.ok) return DEFAULT_POPUP;
		return { ...clean.data, updatedAt: row.updated_at };
	} catch {
		// Table not migrated yet: keep the dashboard working with the default copy.
		return DEFAULT_POPUP;
	}
}

export async function savePopup(db: DB, raw: Record<string, unknown>): Promise<PopupResult> {
	const clean = sanitizePopupInput(raw);
	if (!clean.ok) return clean;
	const now = Date.now();
	const data = clean.data;

	await run(
		db,
		`INSERT INTO site_popup (id, enabled, title, body, cta_label, cta_href, updated_at)
		 VALUES (1, ?, ?, ?, ?, ?, ?)
		 ON CONFLICT(id) DO UPDATE SET
			enabled = excluded.enabled,
			title = excluded.title,
			body = excluded.body,
			cta_label = excluded.cta_label,
			cta_href = excluded.cta_href,
			updated_at = excluded.updated_at`,
		data.enabled ? 1 : 0,
		data.title,
		data.body,
		data.ctaLabel,
		data.ctaHref,
		now
	);

	return { ok: true, data: { ...data, updatedAt: now } };
}
