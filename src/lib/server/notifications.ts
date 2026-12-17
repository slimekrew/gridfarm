/**
 * Broadcast notifications: one row in `notifications` goes to every user.
 * `notification_reads` is the per-user receipt table; no row means unread.
 * Title/body are stored as plain text and rendered escaped on the client.
 */

import type { DB } from './db';
import { all, first, newId, run } from './db';
import { NOTIFICATION_LIMITS, type NotificationFeed, type NotificationItem } from '#lib/notifications';

export type SendNotificationResult =
	| { ok: true; notification: NotificationItem }
	| { ok: false; error: string };

function cleanText(value: unknown, max: number, multiline: boolean): string {
	const raw = typeof value === 'string' ? value : '';
	const normalised = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
	const collapsed = multiline
		? normalised.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
		: normalised.replace(/\s+/g, ' ').trim();
	return collapsed.slice(0, max).trim();
}

export async function sendNotification(db: DB, raw: Record<string, unknown>): Promise<SendNotificationResult> {
	const title = cleanText(raw.title, NOTIFICATION_LIMITS.title, false);
	const body = cleanText(raw.body, NOTIFICATION_LIMITS.body, true);
	if (!title) return { ok: false, error: 'Add a notification title.' };
	if (!body) return { ok: false, error: 'Add notification content.' };

	const id = newId('ntf');
	const createdAt = Date.now();
	await run(
		db,
		'INSERT INTO notifications (id, title, body, created_at) VALUES (?, ?, ?, ?)',
		id,
		title,
		body,
		createdAt
	);
	return { ok: true, notification: { id, title, body, createdAt, read: false } };
}

export async function listNotifications(
	db: DB,
	userId: string,
	limit = NOTIFICATION_LIMITS.pageSize
): Promise<NotificationFeed> {
	try {
		const cap = Math.min(Math.max(limit, 1), 100);
		const [rows, count] = await Promise.all([
			all<{ id: string; title: string; body: string; created_at: number; read_at: number | null }>(
				db,
				`SELECT n.id, n.title, n.body, n.created_at, r.read_at
				 FROM notifications n
				 LEFT JOIN notification_reads r
				   ON r.notification_id = n.id AND r.user_id = ?
				 ORDER BY n.created_at DESC, n.id DESC
				 LIMIT ?`,
				userId,
				cap
			),
			first<{ unread: number }>(
				db,
				`SELECT COUNT(*) AS unread
				 FROM notifications n
				 LEFT JOIN notification_reads r
				   ON r.notification_id = n.id AND r.user_id = ?
				 WHERE r.read_at IS NULL`,
				userId
			)
		]);
		return {
			items: rows.map((row) => ({
				id: row.id,
				title: row.title,
				body: row.body,
				createdAt: row.created_at,
				read: row.read_at !== null
			})),
			unread: Number(count?.unread ?? 0)
		};
	} catch {
		// Table not migrated yet: keep the app shell working with no bell count.
		return { items: [], unread: 0 };
	}
}

export async function markNotificationsRead(db: DB, userId: string): Promise<void> {
	await run(
		db,
		`INSERT OR IGNORE INTO notification_reads (user_id, notification_id, read_at)
		 SELECT ?, id, ? FROM notifications`,
		userId,
		Date.now()
	);
}

export async function listRecentNotifications(db: DB, limit = 20): Promise<NotificationItem[]> {
	const cap = Math.min(Math.max(limit, 1), 100);
	const rows = await all<{ id: string; title: string; body: string; created_at: number }>(
		db,
		'SELECT id, title, body, created_at FROM notifications ORDER BY created_at DESC, id DESC LIMIT ?',
		cap
	);
	return rows.map((row) => ({
		id: row.id,
		title: row.title,
		body: row.body,
		createdAt: row.created_at,
		read: true
	}));
}
