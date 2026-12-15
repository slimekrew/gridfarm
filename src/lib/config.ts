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
	/** Trial tiers earn no referral commission and cannot unlock cash bonus credits. */
	isTrial: boolean;
}

export const TIERS: readonly Tier[] = [
	{
		id: 't1',
		name: 'Sprout',
		tagline: 'The starter field',
		price: 200,
		daily: 50,
		days: 30,
		slots: 3,
		isTrial: true
	},
	{
		id: 't2',
		name: 'Grower',
		tagline: 'Day-two cash-out',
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

export const WITHDRAW = {
	min: 100,
	max: 50000,
	feeRate: 0.04,
	feeFlat: 3,
	/** One order in flight per account, and a hard 48h cooldown measured from creation. */
	cooldownHours: 48,
	manualReviewAbove: 20000
} as const;

export const BONUS = {
	stages: [
		{ stage: 1, amount: 25, label: 'Phone verified', hint: 'Confirm your number once.' },
		{ stage: 2, amount: 25, label: 'First Grower', hint: 'Buy Grower or above. Sprout buyers get credit instead.' },
		{ stage: 3, amount: 25, label: 'First payout', hint: 'Unlocks the moment a payout is marked sent.' },
		{ stage: 4, amount: 25, label: '7 days active', hint: 'Open the app on seven separate days.' }
	],
	total: 100,
	/** Purchase of this tier or above unlocks stage 2 as withdrawable cash. */
	cashTier: 't2' as TierId,
	/** Below that, the same amount lands as spend-only upgrade credit. */
	upgradeCreditAmount: 25,
	sproutDiscount: 25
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

export const APP_NAME = 'EarnValley';
