/** Shared popup types and field limits (safe for client + server imports). */

export interface PopupSettings {
	enabled: boolean;
	title: string;
	body: string;
	ctaLabel: string;
	ctaHref: string;
	updatedAt: number;
}

export type PopupInput = Pick<PopupSettings, 'enabled' | 'title' | 'body' | 'ctaLabel' | 'ctaHref'>;

export const POPUP_LIMITS = {
	title: 160,
	body: 1200,
	ctaLabel: 50,
	ctaHref: 500
} as const;
