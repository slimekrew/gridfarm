/** Client-safe affiliate constants and shapes. No server imports. */
import { AFFILIATE, type TierId } from '#lib/config';

export const AFFILIATE_SESSION_COOKIE = 'af_session';

export interface AffiliateSession {
	id: string;
	username: string;
	referralCode: string;
	createdAt: number;
}

export interface AffiliateSaleView {
	id: string;
	buyer: string;
	tier: TierId;
	tierName: string;
	price: number;
	amount: number;
	createdAt: number;
}

export interface AffiliateAccountSnapshot {
	earned: number;
	held: number;
	lifetimeEarned: number;
	lifetimeWithdrawn: number;
}

export { AFFILIATE };
