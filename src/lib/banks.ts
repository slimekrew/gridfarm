/**
 * Payout destinations supported by GKAS Pay-Out. Shared by server and client:
 * no secrets, no I/O. `code` is the exact `bankCode` value GKAS expects.
 */

export type BankCode = 'GCASH' | 'MAYA' | 'GTB';

export interface BankOption {
	code: BankCode;
	/** Short display name. */
	label: string;
	/** Legal/network name shown in account details. */
	name: string;
	/** Public path to the downloaded brand logo. */
	icon: string;
	/** Light or dark tile so the logo stays legible. */
	tileClass: string;
	numberLabel: string;
	placeholder: string;
	hint: string;
}

export const BANKS: readonly BankOption[] = [
	{
		code: 'GCASH',
		label: 'GCash',
		name: 'GCash',
		icon: '/banks/gcash.svg',
		tileClass: 'bg-white ring-1 ring-line',
		numberLabel: 'GCash mobile number',
		placeholder: '09171234567',
		hint: 'PH mobile number linked to your GCash account.'
	},
	{
		code: 'MAYA',
		label: 'Maya',
		name: 'Maya',
		icon: '/banks/maya.svg',
		tileClass: 'bg-[#0c0c14]',
		numberLabel: 'Maya mobile number',
		placeholder: '09171234567',
		hint: 'PH mobile number linked to your Maya wallet.'
	},
	{
		code: 'GTB',
		label: 'GoTyme',
		name: 'GoTyme Bank',
		icon: '/banks/gotyme.svg',
		tileClass: 'bg-white ring-1 ring-line',
		numberLabel: 'GoTyme account number',
		placeholder: '09171234567',
		hint: 'Account number shown in your GoTyme Bank app.'
	}
] as const;

export const BANK_BY_CODE = Object.fromEntries(BANKS.map((b) => [b.code, b])) as Record<
	BankCode,
	BankOption
>;

export function isBankCode(value: string): value is BankCode {
	return value === 'GCASH' || value === 'MAYA' || value === 'GTB';
}

export function bankByCode(value: string | null | undefined): BankOption | null {
	return value && isBankCode(value) ? BANK_BY_CODE[value] : null;
}

/** Canonical account number for a destination, or null when malformed. */
export function normaliseBankNumber(code: BankCode, raw: string): string | null {
	const digits = raw.replace(/[^\d]/g, '');
	if (code === 'GCASH' || code === 'MAYA') {
		if (digits.length === 12 && digits.startsWith('639')) return `0${digits.slice(2)}`;
		if (digits.length === 11 && digits.startsWith('09')) return digits;
		if (digits.length === 10 && digits.startsWith('9')) return `0${digits}`;
		return null;
	}
	// GoTyme: mobile-linked or account-number destinations, 9-16 digits.
	if (digits.length < 9 || digits.length > 16) return null;
	return digits;
}
