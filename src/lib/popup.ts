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
	title: 80,
	body: 600,
	ctaLabel: 40,
	ctaHref: 200
} as const;
