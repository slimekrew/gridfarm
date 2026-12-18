import * as engine from '#lib/server/engine';
import * as payments from '#lib/server/payments';
import * as affiliates from '#lib/server/affiliates';
import type { DB } from '#lib/server/db';
import type { GkasOrder } from '#lib/server/gkas';
import type { PaymentOrderRow } from '#lib/server/payments';
import type { WithdrawSource } from '#lib/server/engine';

declare global {
	var __TEST_ENV: Record<string, unknown> | undefined;
}

async function dispatch(op: string, args: unknown[]): Promise<unknown> {
	const env = globalThis.__TEST_ENV ?? {};
	const db = env.DB as DB;

	switch (op) {
		case 'settle':
			return payments.settlePayInFromGateway(
				db,
				args[0] as PaymentOrderRow,
				args[1] as GkasOrder
			);
		case 'webhook':
			return payments.handleGkasWebhook(db, args[0] as string, args[1] as Record<string, string>);
		case 'sendWithdrawalViaGkas':
			return payments.sendWithdrawalViaGkas(db, args[0] as string);
		case 'createFarmOrder':
			return payments.createFarmOrder(db, args[0] as string, args[1] as string);
		case 'listVisibleOrders':
			return payments.listVisibleOrders(db, args[0] as string);
		case 'requestWithdrawal':
			return engine.requestWithdrawal(
				db,
				args[0] as string,
				args[1] as number,
				args[2] as string,
				(args[3] as WithdrawSource | undefined) ?? 'earned',
				args[4] as number | undefined,
				args[5] as 'GCASH' | 'MAYA' | 'GTB' | undefined,
				args[6] as string | undefined
			);
		case 'cancelWithdrawal':
			return engine.cancelWithdrawal(db, args[0] as string, args[1] as string);
		case 'adminAdvance':
			return engine.adminAdvance(db, args[0] as string, args[1] as 'approve' | 'send' | 'reject');
		case 'withdrawState':
			return engine.withdrawState(db, args[0] as string, args[1] as number | undefined);
		case 'accrueFarms':
			return engine.accrueFarms(db, (args[0] as string | undefined) ?? undefined);
		case 'createAffiliate':
			return affiliates.createAffiliate(db, args[0] as string, args[1] as string, (args[2] as string | null) ?? null);
		case 'creditAffiliateSale':
			return affiliates.creditAffiliateSale(
				db,
				args[0] as string,
				args[1] as 't1' | 't2' | 't3' | 't4',
				args[2] as number,
				args[3] as string,
				args[4] as string,
				args[5] as number
			);
		case 'affiliateWithdrawState':
			return affiliates.affiliateWithdrawState(db, args[0] as string, args[1] as number | undefined);
		case 'requestAffiliateWithdrawal':
			return affiliates.requestAffiliateWithdrawal(
				db,
				args[0] as string,
				args[1] as number,
				args[2] as string,
				args[3] as number | undefined,
				args[4] as 'GCASH' | 'MAYA' | 'GTB' | undefined,
				args[5] as string | null | undefined
			);
		case 'adminAdvanceAffiliateWithdrawal':
			return affiliates.adminAdvanceAffiliateWithdrawal(
				db,
				args[0] as string,
				args[1] as 'approve' | 'send' | 'reject'
			);
		case 'listAffiliatesForAdmin':
			return affiliates.listAffiliatesForAdmin(db, 200);
		default:
			throw new Error(`unknown op: ${op}`);
	}
}

export default {
	async fetch(request: Request, env: Record<string, unknown>): Promise<Response> {
		globalThis.__TEST_ENV = env;
		const { op, args } = (await request.json()) as { op: string; args: unknown[] };
		try {
			const result = await dispatch(op, args ?? []);
			return Response.json({ ok: true, result });
		} catch (error) {
			return Response.json({
				ok: false,
				error: error instanceof Error ? (error.stack ?? error.message) : String(error)
			});
		}
	}
};
