/**
 * Dashboard popup settings stored in the single-row `site_popup` table.
 *
 * Shared between the main app (read-only render) and the admin worker (edit).
 * Title/body accept a small safe HTML markup subset (bold, italic, underline,
 * strike, line breaks, links). Everything else is stripped or escaped before
 * it reaches the page. Button links may point anywhere: http(s), mailto, tel,
 * same-site paths, or anchors — never javascript:/data: URLs.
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
	body: 'Plant a farm, watch it grow, and cash out your earnings every other day. Start with a Sprout farm for just ₱200 and earn ₱75 a day.',
	ctaLabel: 'Start farming',
	ctaHref: '/farm',
	updatedAt: 0
};

const ALLOWED_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'strike', 'br', 'a']);
const BLOCKED_CONTENT =
	/<(script|style|iframe|object|embed|svg|math|template|noscript|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const TAG_RE = /<\/?([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
const HREF_ATTR_RE = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

/** Escape text while leaving already-encoded entities (`&amp;`, `&#39;`) intact. */
function escapeEntities(value: string): string {
	return value
		.replace(/&(?!#?\w+;)/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

function escapeAttr(value: string): string {
	return value
		.replace(/&(?!#?\w+;)/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

function decodeAttr(value: string): string {
	return value
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&');
}

/** Plain text sanitizer for button labels. */
function cleanText(value: unknown, max: number): string {
	const raw = typeof value === 'string' ? value : '';
	const noTags = raw.replace(/<[^>]*>/g, ' ').replace(/[<>]/g, '');
	const noControls = noTags.replace(/[\u0000-\u001F\u007F]/g, ' ');
	return noControls.replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

/** Any safe link: http/https, mailto, tel, same-site path, or #anchor. */
function cleanHref(value: unknown): string | null {
	let raw = typeof value === 'string' ? value.trim() : '';
	if (!raw || raw.length > POPUP_LIMITS.ctaHref) return null;
	if (/[\u0000-\u001F\u007F]/.test(raw)) return null;
	if (/^(javascript|data|vbscript|file):/i.test(raw)) return null;

	if (/^https?:\/\//i.test(raw)) {
		try {
			const url = new URL(raw);
			if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
			return url.href;
		} catch {
			return null;
		}
	}

	if (/^mailto:/i.test(raw) || /^tel:/i.test(raw)) {
		if (/\s/.test(raw)) return null;
		return raw;
	}

	if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\')) {
		if (/\s/.test(raw)) return null;
		return raw;
	}

	if (raw.startsWith('#') && !/\s/.test(raw)) return raw;

	return null;
}

function processText(text: string, multiline: boolean): string {
	const normalized = text.replace(/\r\n?/g, '\n');
	if (multiline) {
		const cleaned = normalized
			.replace(/[ \t]+/g, ' ')
			.replace(/\n{3,}/g, '\n\n');
		return escapeEntities(cleaned).replace(/\n/g, '<br>');
	}
	return escapeEntities(normalized.replace(/\s+/g, ' '));
}

/**
 * Sanitizes admin-entered markup to an allowlist of tags/attributes.
 * Idempotent: running it over already-sanitized output keeps the same result.
 */
export function sanitiseMarkup(value: unknown, max: number, multiline = false): string {
	const rawInput = typeof value === 'string' ? value : '';
	const raw = rawInput.replace(/\r\n?/g, '\n').slice(0, max);
	const stripped = raw
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(BLOCKED_CONTENT, ' ');

	let out = '';
	let last = 0;
	let openAnchors = 0;
	let match: RegExpExecArray | null;
	TAG_RE.lastIndex = 0;

	while ((match = TAG_RE.exec(stripped))) {
		out += processText(stripped.slice(last, match.index), multiline);
		last = TAG_RE.lastIndex;

		const full = match[0];
		const tag = match[1].toLowerCase();
		const closing = full.startsWith('</');
		const attrs = match[2] ?? '';

		if (!ALLOWED_TAGS.has(tag)) continue;

		if (tag === 'br') {
			if (!closing) out += '<br>';
			continue;
		}

		if (tag === 'a') {
			if (closing) {
				if (openAnchors > 0) {
					out += '</a>';
					openAnchors -= 1;
				}
				continue;
			}
			const hrefMatch = attrs.match(HREF_ATTR_RE);
			const rawHref = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '') : '';
			const safeHref = cleanHref(decodeAttr(rawHref));
			if (!safeHref) continue;
			const external = /^https?:/i.test(safeHref);
			const extra = external ? ' target="_blank" rel="noopener noreferrer"' : '';
			out += `<a href="${escapeAttr(safeHref)}"${extra}>`;
			openAnchors += 1;
			continue;
		}

		out += closing ? `</${tag}>` : `<${tag}>`;
	}

	out += processText(stripped.slice(last), multiline);
	while (openAnchors > 0) {
		out += '</a>';
		openAnchors -= 1;
	}
	return out.trim();
}

export function sanitizePopupInput(
	raw: Record<string, unknown>
): { ok: true; data: PopupInput } | { ok: false; error: string } {
	const title = sanitiseMarkup(raw.title, POPUP_LIMITS.title, false);
	const body = sanitiseMarkup(raw.body, POPUP_LIMITS.body, true);
	const ctaLabel = cleanText(raw.ctaLabel, POPUP_LIMITS.ctaLabel);
	const ctaHref = cleanHref(raw.ctaHref);
	const enabled = raw.enabled === true || raw.enabled === 'on' || raw.enabled === '1' || raw.enabled === 1;

	if (!title) return { ok: false, error: 'Add a popup title.' };
	if (!body) return { ok: false, error: 'Add popup message text.' };
	if (!ctaLabel) return { ok: false, error: 'Add a button label.' };
	if (!ctaHref) {
		return { ok: false, error: 'Button link must be a valid http(s) URL, mailto/tel link, same-site path, or #anchor.' };
	}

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
