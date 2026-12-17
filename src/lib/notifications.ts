/** Shared notification types and field limits (safe for client + server imports). */

export interface NotificationItem {
	id: string;
	title: string;
	body: string;
	createdAt: number;
	read: boolean;
}

export interface NotificationFeed {
	items: NotificationItem[];
	unread: number;
}

export const NOTIFICATION_LIMITS = {
	title: 120,
	body: 2000,
	pageSize: 30
} as const;
