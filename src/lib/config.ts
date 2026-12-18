/**
 * Single source of truth for the ladder, limits and timing.
 * Shared by server and client: no secrets, no I/O.
 * All money values are whole pesos (integers). Never floats.
 */

export type TierId = 't1' | 't2' | 't3' | 't4';

export interface Tier {
	id: TierId;
	name: string;
	tagline: string;
	price: number;
	daily: number;
	days: number;
	slots: number;
	/** Starter tier. Kept for labelling only — every tier pays referral commission. */
	isTrial: boolean;
}

export const TIERS: readonly Tier[] = [
	{
		id: 't1',
		name: 'Sprout',
		tagline: 'The starter field',
		price: 200,
		daily: 75,
		days: 30,
		slots: 3,
		isTrial: true
	},
	{
		id: 't2',
		name: 'Grower',
		tagline: 'Best all-rounder',
		price: 800,
		daily: 225,
		days: 60,
		slots: 5,
		isTrial: false
	},
	{
		id: 't3',
		name: 'Operator',
		tagline: 'Built for volume',
		price: 3000,
		daily: 930,
		days: 60,
		slots: 5,
		isTrial: false
	},
	{
		id: 't4',
		name: 'Elite',
		tagline: 'Top of the ladder',
		price: 12000,
		daily: 4200,
		days: 60,
		slots: 3,
		isTrial: false
	}
] as const;

export const TIER_BY_ID = Object.fromEntries(TIERS.map((t) => [t.id, t])) as Record<TierId, Tier>;

export const TOTAL_SLOTS = TIERS.reduce((sum, t) => sum + t.slots, 0);

/** One farm window. Every farm pays its first credit 24h after purchase, then every 24h. */
export const PAYOUT_INTERVAL_MS = 24 * 60 * 60 * 1000;

export const WITHDRAW = {
	min: 100,
	max: 50000,
	feeRate: 0.025,
	feeFlat: 0,
	/** Payout window and daily cap, in Asia/Manila (UTC+8). */
	windowStartHour: 11,
	windowEndHour: 23,
	dailyLimit: 3,
	manualReviewAbove: 20000,
	/** An account must have bought at least one farm before it can cash out. */
	requiresFarm: true
} as const;

/** Straight cash, credited once, at signup. */
export const SIGNUP_BONUS = 50;

export const REFERRAL = {
	/** 10% of the invited user's tier price, credited to the inviter's earned balance. */
	rate: 0.1,
	percentLabel: '10%',
	codePrefix: 'EV'
} as const;

export const AFFILIATE = {
	/** Same 10% tier-price commission, tracked on the affiliate's own ledger. */
	rate: 0.1,
	percentLabel: '10%',
	codePrefix: 'AFF'
} as const;

export const SIGNUP_TIERS = TIERS.map((t) => t.id);

export function feeFor(amount: number): number {
	return Math.floor(amount * WITHDRAW.feeRate) + WITHDRAW.feeFlat;
}

export function netOf(amount: number): number {
	return amount - feeFor(amount);
}

export function multipleOf(tier: Tier): number {
	return (tier.daily * tier.days) / tier.price;
}

export function breakEvenDays(tier: Tier): number {
	return tier.price / tier.daily;
}

export function commissionFor(tier: Tier): number {
	return Math.floor(tier.price * REFERRAL.rate);
}

export function affiliateCommissionFor(tier: Tier): number {
	return Math.floor(tier.price * AFFILIATE.rate);
}

export const APP_NAME = 'EarnValley';
