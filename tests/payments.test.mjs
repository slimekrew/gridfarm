import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');
const { getPlatformProxy } = await import('wrangler');
const { pathToFileURL } = await import('node:url');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GKAS_KEY = 'test-gkas-api-key';
const GKAS_RELAY_SECRET = 'test-relay-secret';

// --- in-process fake GKAS relay (the Worker calls this as GKAS_RELAY_URL) ---
const relayOrders = new Map(); // orderNo -> 'success' | 'failed' | 'pending'
const relayPayoutBodies = new Map(); // orderNo -> parsed POST /proxy/order body
let relayCounter = 0;
let relayDelayMs = 120;
const relayServer = http.createServer((req, res) => {
	const url = new URL(req.url, 'http://127.0.0.1');
	const chunks = [];
	req.on('data', (c) => chunks.push(c));
	req.on('end', () => {
		if (req.headers.authorization !== `Bearer ${GKAS_RELAY_SECRET}`) {
			res.writeHead(401, { 'content-type': 'application/json' });
			res.end(JSON.stringify({ success: false, code: 'RELAY_UNAUTHORIZED' }));
			return;
		}
		const reply = (status, body) => {
			res.writeHead(status, { 'content-type': 'application/json' });
			res.end(JSON.stringify(body));
		};
		if (req.method === 'POST' && url.pathname === '/proxy/order') {
			const orderNo = `PAYOUT_${++relayCounter}`;
			try {
				relayPayoutBodies.set(orderNo, JSON.parse(Buffer.concat(chunks).toString('utf8')));
			} catch {
				relayPayoutBodies.set(orderNo, null);
			}
			relayOrders.set(orderNo, 'success');
			setTimeout(() => reply(200, { success: true, data: { orderNo, status: 'PROCESSING' } }), relayDelayMs);
			return;
		}
		if (req.method === 'POST' && url.pathname === '/pay/order') {
			const orderNo = `PAYIN_${++relayCounter}`;
			reply(200, {
				success: true,
				data: {
					orderNo,
					paymentUrl: `https://pay.example/checkout/${orderNo}`,
					status: 'PENDING'
				}
			});
			return;
		}
		if (req.method === 'GET' && url.pathname === '/order') {
			const orderNo = url.searchParams.get('orderNo') ?? '';
			const status = relayOrders.get(orderNo) ?? 'success';
			reply(200, {
				success: true,
				data: { orderNo, status, grossAmount: 200, netAmount: 195, merchantFee: 5 }
			});
			return;
		}
		reply(404, { success: false, code: 'RELAY_NOT_FOUND' });
	});
});

let relayPort = 0;
let platform;
let env;
let db;
let bundlePath;
let workerMod;

async function bundleWorker() {
	const outdir = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-test-'));
	bundlePath = path.join(outdir, 'worker.mjs');
	await esbuild.build({
		entryPoints: [path.join(ROOT, 'tests/worker-entry.ts')],
		outfile: bundlePath,
		bundle: true,
		format: 'esm',
		platform: 'neutral',
		target: 'es2022',
		alias: { '#lib': path.join(ROOT, 'src/lib') },
		plugins: [
			{
				name: 'stub-cloudflare-workers',
				setup(build) {
					build.onResolve({ filter: /^cloudflare:workers$/ }, () => ({
						path: 'cloudflare:workers',
						namespace: 'stub'
					}));
					build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
						contents:
							'export const env = new Proxy({}, { get: (_t, key) => (globalThis.__TEST_ENV ?? {})[key] });',
						loader: 'js'
					}));
				}
			}
		]
	});
}

async function applyMigrations(database) {
	const dir = path.join(ROOT, 'migrations');
	const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
	for (const file of files) {
		const raw = fs.readFileSync(path.join(dir, file), 'utf8');
		const body = raw
			.split('\n')
			.filter((line) => !line.trim().startsWith('--'))
			.join('\n');
		for (const stmt of body.split(';').map((s) => s.trim()).filter(Boolean)) {
			await database.prepare(stmt).run();
		}
	}
}

async function sql(query, ...params) {
	return db.prepare(query).bind(...params).run();
}
async function first(query, ...params) {
	return db.prepare(query).bind(...params).first();
}

async function call(op, ...args) {
	const res = await workerMod.default.fetch(
		new Request('https://test.internal/rpc', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ op, args })
		}),
		env
	);
	const body = await res.json();
	if (!body.ok) throw new Error(`${op} failed: ${body.error}`);
	return body.result;
}

async function seedUser(id, earned = 0, held = 0) {
	await sql(
		`INSERT INTO users (id, email, phone, password_hash, salt, is_admin, created_at, active_days, referral_code, payout_name, gcash_number)
		 VALUES (?, ?, ?, 'x', 'x', 0, ?, 1, ?, 'Test User', '09171234567')`,
		id,
		`${id}@test.local`,
		`unset:${id}`,
		Date.now(),
		`EV${id.slice(-6).toUpperCase()}`
	);
	await sql(
		`INSERT INTO accounts (user_id, available, pending, held, upgrade_credit, earned)
		 VALUES (?, 0, 0, ?, 0, ?)`,
		id,
		held,
		earned
	);
}

async function seedFarm(id, userId, tier = 't1', status = 'ACTIVE') {
	await sql(
		`INSERT INTO farms (id, user_id, tier, price, daily, days, started_day, expires_day, days_credited, next_payout_at, status)
		 VALUES (?, ?, ?, 200, 75, 30, '2026-12-01', '2026-12-31', 0, ?, ?)`,
		id,
		userId,
		tier,
		Date.now() + 86_400_000,
		status
	);
}

async function seedPaymentOrder(id, userId, amount = 200, tier = 't1', provider = `PAYIN_${id}`) {
	const now = Date.now();
	await sql(
		`INSERT INTO payment_orders (id, user_id, purpose, tier, amount, status, provider_order_no, channel, created_at, expires_at, updated_at)
		 VALUES (?, ?, 'farm', ?, ?, 'PENDING', ?, 'GCASH', ?, ?, ?)`,
		id,
		userId,
		tier,
		amount,
		provider,
		now,
		now + 15 * 60_000,
		now
	);
}

function signWebhook(body) {
	const sig = crypto.createHmac('sha256', GKAS_KEY).update(body).digest('hex');
	return {
		'content-type': 'application/json',
		'x-gkas-signature': `sha256=${sig}`
	};
}

test.before(async () => {
	await new Promise((resolve) => relayServer.listen(0, '127.0.0.1', resolve));
	relayPort = relayServer.address().port;
	await bundleWorker();
	const persistPath = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-d1-'));
	platform = await getPlatformProxy({
		persist: { path: persistPath },
		log: { level: 'error' }
	});
	env = {
		...platform.env,
		GKAS_RELAY_URL: `http://127.0.0.1:${relayPort}`,
		GKAS_RELAY_SECRET,
		GKAS_API_KEY: GKAS_KEY,
		GKAS_WEBHOOK_URL: 'https://test.internal/api/webhooks/gkas'
	};
	db = env.DB;
	await applyMigrations(db);
	workerMod = await import(pathToFileURL(bundlePath).href);
});

test.after(async () => {
	await platform?.dispose();
	await new Promise((resolve) => relayServer.close(resolve));
});

test.beforeEach(async () => {
	for (const table of [
		'commissions',
		'ledger',
		'farms',
		'withdrawals',
		'payment_orders',
		'payment_events',
		'accounts',
		'payout_accounts',
		'affiliate_withdrawals',
		'affiliate_payout_accounts',
		'affiliate_sales',
		'affiliate_sessions',
		'affiliate_accounts',
		'affiliates',
		'users',
		'sessions',
		'rate_limits'
	]) {
		await sql(`DELETE FROM ${table}`);
	}
	relayOrders.clear();
	relayPayoutBodies.clear();
	relayDelayMs = 120;
});

test('amount mismatch is not terminal; a later correct success fulfils exactly once', async () => {
	await seedUser('usr_a');
	await seedPaymentOrder('pay_a', 'usr_a');
	const order = await first('SELECT * FROM payment_orders WHERE id = ?', 'pay_a');

	const mismatch = await call(
		'settle',
		order,
		{ orderNo: 'PAYIN_pay_a', status: 'success', grossAmount: 150 }
	);
	assert.equal(mismatch.settled, false);
	const afterMismatch = await first('SELECT status, error FROM payment_orders WHERE id = ?', 'pay_a');
	assert.equal(afterMismatch.status, 'PENDING', 'mismatch must leave the order claimable');
	assert.match(afterMismatch.error, /Amount mismatch/);

	const ok = await call(
		'settle',
		order,
		{ orderNo: 'PAYIN_pay_a', status: 'success', grossAmount: 200 }
	);
	assert.equal(ok.settled, true);
	const final = await first('SELECT status FROM payment_orders WHERE id = ?', 'pay_a');
	assert.equal(final.status, 'FULFILLED');
	assert.equal((await first('SELECT COUNT(*) AS n FROM farms WHERE user_id = ?', 'usr_a')).n, 1);

	// Replaying success after FULFILLED is a no-op (no second farm).
	await call('settle', order, { orderNo: 'PAYIN_pay_a', status: 'success', grossAmount: 200 });
	assert.equal((await first('SELECT COUNT(*) AS n FROM farms WHERE user_id = ?', 'usr_a')).n, 1);
});

test('concurrent settlement with a full slot credits earned exactly once', async () => {
	await seedUser('usr_b', 0);
	for (const i of [1, 2, 3]) await seedFarm(`frm_b${i}`, 'usr_b');
	await seedPaymentOrder('pay_b', 'usr_b');
	const order = await first('SELECT * FROM payment_orders WHERE id = ?', 'pay_b');
	// Simulate two settlement paths racing after the order was already claimed PAID.
	await sql(`UPDATE payment_orders SET status = 'PAID' WHERE id = 'pay_b'`);

	const gateway = { orderNo: 'PAYIN_pay_b', status: 'success', grossAmount: 200 };
	const [r1, r2] = await Promise.all([
		call('settle', order, gateway),
		call('settle', order, gateway)
	]);
	assert.equal(r1.settled, true);
	assert.equal(r2.settled, true);

	const acct = await first('SELECT earned, available FROM accounts WHERE user_id = ?', 'usr_b');
	assert.equal(acct.earned, 200, 'overpayment must land in earned once, not double');
	assert.equal(acct.available, 0);
	const credits = await first(
		`SELECT COUNT(*) AS n FROM ledger WHERE user_id = ? AND kind = 'FARM_CREDIT'`,
		'usr_b'
	);
	assert.equal(credits.n, 1);
});

test('payout in flight cannot be cancelled, rejected, or manually marked sent; webhook settles once', async () => {
	await seedUser('usr_c', 500, 0);
	await seedFarm('frm_c', 'usr_c');
	const now = Date.parse('2026-12-17T04:00:00Z'); // 12:00 Asia/Manila
	const req = await call(
		'requestWithdrawal',
		'usr_c',
		200,
		'09171234567',
		'earned',
		now
	);
	assert.equal(req.ok, true);
	const wid = req.data.id;

	const sending = call('sendWithdrawalViaGkas', wid);
	await new Promise((r) => setTimeout(r, 40)); // relay call is now in flight (120ms delay)

	const cancelDuring = await call('cancelWithdrawal', 'usr_c', wid);
	assert.equal(cancelDuring.ok, false, 'cancel must fail while GKAS submission is in flight');
	const rejectDuring = await call('adminAdvance', wid, 'reject');
	assert.equal(rejectDuring.ok, false, 'reject must fail while GKAS submission is in flight');
	const manualSendDuring = await call('adminAdvance', wid, 'send');
	assert.equal(manualSendDuring.ok, false, 'manual send must fail while GKAS submission is in flight');

	const sent = await sending;
	assert.equal(sent.ok, true);
	assert.match(sent.providerOrderNo, /^PAYOUT_/);

	const cancelAfter = await call('cancelWithdrawal', 'usr_c', wid);
	assert.equal(cancelAfter.ok, false, 'cancel must fail once a provider order exists');
	const rejectAfter = await call('adminAdvance', wid, 'reject');
	assert.equal(rejectAfter.ok, false, 'reject must fail once a provider order exists');
	const manualSendAfter = await call('adminAdvance', wid, 'send');
	assert.equal(manualSendAfter.ok, false, 'manual send must fail once a provider order exists');

	// Signed success webhook settles the payout: hold released, ledger matches held.
	const raw = JSON.stringify({ orderNo: sent.providerOrderNo, status: 'success' });
	const webhook = await call('webhook', raw, signWebhook(raw));
	assert.equal(webhook.status, 200);
	const row = await first('SELECT status, sending_at FROM withdrawals WHERE id = ?', wid);
	assert.equal(row.status, 'SENT');
	assert.equal(row.sending_at, null);
	const acct = await first(
		'SELECT earned, held, lifetime_withdrawn FROM accounts WHERE user_id = ?',
		'usr_c'
	);
	assert.equal(acct.held, 0);
	assert.equal(acct.lifetime_withdrawn, 195, 'lifetime withdrawn tracks the net payout (200 - 5 fee)');
	const ledgerSent = await first(
		`SELECT amount FROM ledger WHERE user_id = ? AND kind = 'WITHDRAW_SENT'`,
		'usr_c'
	);
	assert.equal(ledgerSent.amount, -200, 'ledger must release the full held amount');

	// Replayed webhook must not release the hold a second time.
	await call('webhook', raw, signWebhook(raw));
	const acct2 = await first('SELECT held, lifetime_withdrawn FROM accounts WHERE user_id = ?', 'usr_c');
	assert.equal(acct2.held, 0);
	assert.equal(acct2.lifetime_withdrawn, 195);
});

test('failed GKAS payout releases the hold and returns funds to earned', async () => {
	await seedUser('usr_d', 500, 0);
	await seedFarm('frm_d', 'usr_d');
	const now = Date.parse('2026-12-17T04:00:00Z');
	const req = await call('requestWithdrawal', 'usr_d', 200, '09171234567', 'earned', now);
	assert.equal(req.ok, true);
	const wid = req.data.id;

	const sent = await call('sendWithdrawalViaGkas', wid);
	assert.equal(sent.ok, true);
	relayOrders.set(sent.providerOrderNo, 'failed');

	const raw = JSON.stringify({ orderNo: sent.providerOrderNo, status: 'failed' });
	const webhook = await call('webhook', raw, signWebhook(raw));
	assert.equal(webhook.status, 200);

	const row = await first('SELECT status, payout_error FROM withdrawals WHERE id = ?', wid);
	assert.equal(row.status, 'REJECTED');
	assert.match(row.payout_error, /failed/);
	const acct = await first('SELECT earned, held FROM accounts WHERE user_id = ?', 'usr_d');
	assert.equal(acct.earned, 500, 'funds must return to earned');
	assert.equal(acct.held, 0);
});

test('cancelled or rejected withdrawals release the daily withdrawal slot', async () => {
	await seedUser('usr_e', 1000, 0);
	await seedFarm('frm_e', 'usr_e');
	const now = Date.parse('2026-12-17T04:00:00Z');

	const ids = [];
	for (let i = 0; i < 3; i++) {
		const r = await call('requestWithdrawal', 'usr_e', 100, '09171234567', 'earned', now);
		assert.equal(r.ok, true, `request ${i + 1} should succeed`);
		ids.push(r.data.id);
	}
	const fourth = await call('requestWithdrawal', 'usr_e', 100, '09171234567', 'earned', now);
	assert.equal(fourth.ok, false);
	assert.match(fourth.error, /3 withdrawals limit/);

	const cancelled = await call('cancelWithdrawal', 'usr_e', ids[0]);
	assert.equal(cancelled.ok, true);
	const retry = await call('requestWithdrawal', 'usr_e', 100, '09171234567', 'earned', now);
	assert.equal(retry.ok, true, 'a cancelled withdrawal must free a daily slot');

	const rejected = await call('adminAdvance', ids[1], 'reject');
	assert.equal(rejected.ok, true);
	const state = await call('withdrawState', 'usr_e', now);
	assert.equal(state.dailyCount, 2, 'only live requests count toward the cap');
});

test('Maya and GoTyme payouts send the selected bankCode and snapshotted account details', async () => {
	await seedUser('usr_f', 2000, 0);
	await seedFarm('frm_f', 'usr_f');
	const now = Date.parse('2026-12-17T04:00:00Z');

	for (const [bank, number, name, expected] of [
		['MAYA', '09175551234', 'Mika Santos', /^PAYOUT_/],
		['GTB', '123456789012', 'Mika Santos', /^PAYOUT_/]
	]) {
		const req = await call('requestWithdrawal', 'usr_f', 200, number, 'earned', now, bank, name);
		assert.equal(req.ok, true, `${bank} request should succeed`);
		const sent = await call('sendWithdrawalViaGkas', req.data.id);
		assert.equal(sent.ok, true);
		assert.match(sent.providerOrderNo, expected);
		const body = relayPayoutBodies.get(sent.providerOrderNo);
		assert.equal(body.bankCode, bank);
		assert.equal(body.bankNumber, number);
		assert.equal(body.realname, name);
		assert.equal(body.amount, 195);
		const row = await first('SELECT bank_code, destination, payout_name FROM withdrawals WHERE id = ?', req.data.id);
		assert.equal(row.bank_code, bank);
		assert.equal(row.destination, number);
		assert.equal(row.payout_name, name);
	}
});

test('payout_accounts allows only one account per bank per user', async () => {
	await seedUser('usr_g', 0);
	const now = Date.now();
	await sql(
		`INSERT INTO payout_accounts (user_id, bank_code, account_number, account_name, created_at, updated_at)
		 VALUES (?, 'GCASH', '09170000001', 'Juan Dela Cruz', ?, ?)`,
		'usr_g',
		now,
		now
	);
	let duplicateFailed = false;
	try {
		await sql(
			`INSERT INTO payout_accounts (user_id, bank_code, account_number, account_name, created_at, updated_at)
			 VALUES (?, 'GCASH', '09170000002', 'Juan Dela Cruz', ?, ?)`,
			'usr_g',
			now,
			now
		);
	} catch {
		duplicateFailed = true;
	}
	assert.equal(duplicateFailed, true, 'second account for the same bank must be rejected');
	await sql(
		`INSERT INTO payout_accounts (user_id, bank_code, account_number, account_name, created_at, updated_at)
		 VALUES (?, 'MAYA', '09170000003', 'Juan Dela Cruz', ?, ?)`,
		'usr_g',
		now,
		now
	);
	const count = await first('SELECT COUNT(*) AS n FROM payout_accounts WHERE user_id = ?', 'usr_g');
	assert.equal(count.n, 2);
});

test('observed GKAS payin.success webhook body verifies, logs, and settles the order', async () => {
	await seedUser('usr_obs', 0);
	await seedPaymentOrder('pay_obs', 'usr_obs', 200, 't1', 'PAYIN1797519070505204');
	const raw = JSON.stringify({
		event: 'payin.success',
		merchantId: 'M108704',
		orderNo: 'PAYIN1797519070505204',
		tradeNo: 'H88261217225110643068',
		status: 'success',
		amount: 800,
		netAmount: 780,
		fee: 20,
		channel: 'GCASH',
		timestamp: 1797519125628
	});
	const headers = {
		...signWebhook(raw),
		'user-agent': 'GKAS-Webhook/3.0',
		'cf-connecting-ip': '217.160.150.100'
	};
	const res = await call('webhook', raw, headers);
	assert.equal(res.status, 200);

	const ev = await first(
		'SELECT provider_order_no, event, verified, headers, payload FROM payment_events WHERE provider_order_no = ?',
		'PAYIN1797519070505204'
	);
	assert.equal(ev.event, 'payin.success');
	assert.equal(ev.verified, 1);
	assert.match(ev.headers, /GKAS-Webhook\/3\.0/);
	assert.match(ev.payload, /H88261217225110643068/);

	const order = await first('SELECT status FROM payment_orders WHERE id = ?', 'pay_obs');
	assert.equal(order.status, 'FULFILLED');
	const farm = await first('SELECT tier FROM farms WHERE user_id = ?', 'usr_obs');
	assert.equal(farm.tier, 't1');
});

test('invalid webhook signatures are rejected without writing payment_events', async () => {
	const before = await first('SELECT COUNT(*) AS n FROM payment_events');
	const res = await call('webhook', '{"orderNo":"PAYIN_x","status":"success"}', {
		'content-type': 'application/json',
		'x-gkas-signature': 'sha256=deadbeef'
	});
	assert.equal(res.status, 401);
	const after = await first('SELECT COUNT(*) AS n FROM payment_events');
	assert.equal(after.n, before.n, 'unverified webhook must not write a payment_events row');
});

test('blocks a second purchase while a pending payment is unexpired; allows it after expiry', async () => {
	await seedUser('usr_g', 0);
	const firstOrder = await call('createFarmOrder', 'usr_g', 't1');
	assert.equal(firstOrder.ok, true);
	assert.match(firstOrder.order.paymentUrl, /pay\.example/);

	const sameTier = await call('createFarmOrder', 'usr_g', 't1');
	assert.equal(sameTier.ok, false);
	assert.match(sameTier.error, /pending payment/i);
	const otherTier = await call('createFarmOrder', 'usr_g', 't2');
	assert.equal(otherTier.ok, false);
	assert.match(otherTier.error, /pending payment/i);
	const pendingCount = await first(
		`SELECT COUNT(*) AS n FROM payment_orders WHERE user_id = 'usr_g' AND status = 'PENDING'`
	);
	assert.equal(pendingCount.n, 1);

	// Concurrent attempts are serialized by the guarded INSERT: exactly one wins.
	await seedUser('usr_h', 0);
	const [a, b] = await Promise.all([
		call('createFarmOrder', 'usr_h', 't1'),
		call('createFarmOrder', 'usr_h', 't2')
	]);
	assert.equal([a, b].filter((r) => r.ok).length, 1);
	assert.equal([a, b].filter((r) => !r.ok && /pending payment/i.test(r.error)).length, 1);

	// Once the pending order expires, a new checkout is allowed.
	await sql(
		`UPDATE payment_orders SET expires_at = ? WHERE user_id = 'usr_g' AND status = 'PENDING'`,
		Date.now() - 1000
	);
	const afterExpiry = await call('createFarmOrder', 'usr_g', 't1');
	assert.equal(afterExpiry.ok, true);
});

test('expired and non-pending orders are hidden from the pending payments list', async () => {
	await seedUser('usr_i', 0);
	const created = await call('createFarmOrder', 'usr_i', 't1');
	assert.equal(created.ok, true);
	const visible = await call('listVisibleOrders', 'usr_i');
	assert.equal(visible.length, 1);
	assert.equal(visible[0].id, created.order.id);

	// Once expired (or cancelled/failed), the order drops out of the list.
	await sql(
		`UPDATE payment_orders SET expires_at = ? WHERE id = ?`,
		Date.now() - 1000,
		created.order.id
	);
	const afterExpiry = await call('listVisibleOrders', 'usr_i');
	assert.equal(afterExpiry.length, 0);

	const another = await call('createFarmOrder', 'usr_i', 't1');
	assert.equal(another.ok, true);
	await sql(`UPDATE payment_orders SET status = 'CANCELLED' WHERE id = ?`, another.order.id);
	const afterCancel = await call('listVisibleOrders', 'usr_i');
	assert.equal(afterCancel.length, 0);
});

test('crediting a filled slot is idempotent across repeated settlements', async () => {
	await seedUser('usr_f', 0);
	for (const i of [1, 2, 3]) await seedFarm(`frm_f${i}`, 'usr_f');
	await seedPaymentOrder('pay_f', 'usr_f');
	const order = await first('SELECT * FROM payment_orders WHERE id = ?', 'pay_f');
	await call('settle', order, { orderNo: 'PAYIN_pay_f', status: 'success', grossAmount: 200 });
	await call('settle', order, { orderNo: 'PAYIN_pay_f', status: 'success', grossAmount: 200 });
	const acct = await first('SELECT earned FROM accounts WHERE user_id = ?', 'usr_f');
	assert.equal(acct.earned, 200);
});


test('affiliate sale credits 10% once and withdrawals hold, reject, and send cleanly', async () => {
	const created = await call('createAffiliate', 'PromoJuan', 'password123', 'usr_admin');
	assert.equal(created.ok, true);
	assert.match(created.data.referralCode, /^AFF[A-Z0-9]{5}$/);
	const affiliateId = created.data.id;

	await seedUser('usr_buyer');
	await sql('UPDATE users SET referred_by_affiliate = ? WHERE id = ?', affiliateId, 'usr_buyer');
	const now = Date.parse('2026-12-18T04:00:00Z'); // 12:00 Asia/Manila

	// Tier 2: ₱800 → ₱80; replaying the same payment order pays nothing extra.
	assert.equal(await call('creditAffiliateSale', 'usr_buyer', 't2', 800, 'frm_aff1', 'pay_aff1', now), 80);
	assert.equal(await call('creditAffiliateSale', 'usr_buyer', 't2', 800, 'frm_aff1', 'pay_aff1', now), 0);
	// Tier 3: ₱3,000 → ₱300. Balance is now ₱380.
	assert.equal(await call('creditAffiliateSale', 'usr_buyer', 't3', 3000, 'frm_aff2', 'pay_aff2', now), 300);

	const acct = await first('SELECT earned, held, lifetime_earned, lifetime_withdrawn FROM affiliate_accounts WHERE affiliate_id = ?', affiliateId);
	assert.deepEqual({ ...acct }, { earned: 380, held: 0, lifetime_earned: 380, lifetime_withdrawn: 0 });

	const req1 = await call('requestAffiliateWithdrawal', affiliateId, 200, '09171234567', now, 'GCASH', 'Juan Promo');
	assert.equal(req1.ok, true);
	assert.equal(req1.data.fee, 5);
	assert.equal(req1.data.net, 195);
	const afterHold = await first('SELECT earned, held FROM affiliate_accounts WHERE affiliate_id = ?', affiliateId);
	assert.equal(afterHold.earned, 180);
	assert.equal(afterHold.held, 200);

	const rejected = await call('adminAdvanceAffiliateWithdrawal', req1.data.id, 'reject');
	assert.equal(rejected.ok, true);
	const afterReject = await first('SELECT earned, held FROM affiliate_accounts WHERE affiliate_id = ?', affiliateId);
	assert.equal(afterReject.earned, 380);
	assert.equal(afterReject.held, 0);

	const req2 = await call('requestAffiliateWithdrawal', affiliateId, 100, '09171234567', now, 'GCASH', 'Juan Promo');
	assert.equal(req2.ok, true);
	const sent = await call('adminAdvanceAffiliateWithdrawal', req2.data.id, 'send');
	assert.equal(sent.ok, true);
	const afterSend = await first('SELECT earned, held, lifetime_withdrawn FROM affiliate_accounts WHERE affiliate_id = ?', affiliateId);
	assert.equal(afterSend.earned, 280);
	assert.equal(afterSend.held, 0);
	assert.equal(afterSend.lifetime_withdrawn, 98, '₱100 less 2.5% fee = ₱98 net');

	const adminRows = await call('listAffiliatesForAdmin');
	assert.equal(adminRows.length, 1);
	assert.equal(adminRows[0].salesCount, 2);
	assert.equal(adminRows[0].salesVolume, 3800);
	assert.equal(adminRows[0].commissionEarned, 380);
});

test('mark processing then pay sends normal withdrawal via GKAS and webhook settles it', async () => {
	await seedUser('usr_auto', 500, 0);
	await seedFarm('frm_auto', 'usr_auto');
	const now = Date.parse('2026-12-17T04:00:00Z');
	const req = await call('requestWithdrawal', 'usr_auto', 200, '09171234567', 'earned', now);
	assert.equal(req.ok, true);
	const earlyPay = await call('adminAdvance', req.data.id, 'pay');
	assert.equal(earlyPay.ok, false, 'pay is blocked until the payout is marked processing');
	const approved = await call('adminAdvance', req.data.id, 'approve');
	assert.equal(approved.ok, true);
	assert.equal(approved.data.status, 'PROCESSING');
	const queued = await first('SELECT status, provider_order_no FROM withdrawals WHERE id = ?', req.data.id);
	assert.equal(queued.status, 'PROCESSING');
	assert.equal(queued.provider_order_no, null, 'mark processing must not call GKAS');
	const paid = await call('adminAdvance', req.data.id, 'pay');
	assert.equal(paid.ok, true);
	assert.equal(paid.data.status, 'PROCESSING');
	const row = await first('SELECT status, provider_order_no, sending_at FROM withdrawals WHERE id = ?', req.data.id);
	assert.equal(row.status, 'PROCESSING');
	assert.match(row.provider_order_no, /^PAYOUT_/);
	assert.equal(row.sending_at, null);
	const body = relayPayoutBodies.get(row.provider_order_no);
	assert.equal(body.amount, 195);

	const raw = JSON.stringify({ orderNo: row.provider_order_no, status: 'success' });
	const webhook = await call('webhook', raw, signWebhook(raw));
	assert.equal(webhook.status, 200);
	const settled = await first('SELECT status FROM withdrawals WHERE id = ?', req.data.id);
	assert.equal(settled.status, 'SENT');
	const acct = await first('SELECT earned, held, lifetime_withdrawn FROM accounts WHERE user_id = ?', 'usr_auto');
	assert.equal(acct.held, 0);
	assert.equal(acct.lifetime_withdrawn, 195);
});

test('mark processing then pay sends affiliate withdrawal via GKAS and webhook settles it', async () => {
	const created = await call('createAffiliate', 'PromoAuto', 'password123', 'usr_admin');
	const affiliateId = created.data.id;
	await seedUser('usr_auto2');
	await sql('UPDATE users SET referred_by_affiliate = ? WHERE id = ?', affiliateId, 'usr_auto2');
	const sale = await call('creditAffiliateSale', 'usr_auto2', 't3', 3000, 'frm_auto2', 'pay_auto3', Date.now());
	assert.equal(sale, 300);
	const req = await call('requestAffiliateWithdrawal', affiliateId, 200, '09171234567', Date.parse('2026-12-18T04:00:00Z'), 'GCASH', 'Juan Promo');
	assert.equal(req.ok, true);
	const earlyPay = await call('adminAdvanceAffiliateWithdrawal', req.data.id, 'pay');
	assert.equal(earlyPay.ok, false, 'pay is blocked until the payout is marked processing');
	const approved = await call('adminAdvanceAffiliateWithdrawal', req.data.id, 'approve');
	assert.equal(approved.ok, true);
	assert.equal(approved.data.status, 'PROCESSING');
	const queued = await first('SELECT status, provider_order_no FROM affiliate_withdrawals WHERE id = ?', req.data.id);
	assert.equal(queued.status, 'PROCESSING');
	assert.equal(queued.provider_order_no, null, 'mark processing must not call GKAS');
	const paid = await call('adminAdvanceAffiliateWithdrawal', req.data.id, 'pay');
	assert.equal(paid.ok, true);
	const row = await first('SELECT status, provider_order_no, sending_at FROM affiliate_withdrawals WHERE id = ?', req.data.id);
	assert.equal(row.status, 'PROCESSING');
	assert.match(row.provider_order_no, /^PAYOUT_/);
	assert.equal(row.sending_at, null);
	const raw = JSON.stringify({ orderNo: row.provider_order_no, status: 'success' });
	const webhook = await call('webhook', raw, signWebhook(raw));
	assert.equal(webhook.status, 200);
	const settled = await first('SELECT status FROM affiliate_withdrawals WHERE id = ?', req.data.id);
	assert.equal(settled.status, 'SENT');
	const acct = await first('SELECT earned, held, lifetime_withdrawn FROM affiliate_accounts WHERE affiliate_id = ?', affiliateId);
	assert.equal(acct.held, 0);
	assert.equal(acct.lifetime_withdrawn, 195, 'net ₱195 after 2.5% fee on ₱200');
});

test('gbloodlocote cashout auto-sends without admin confirmation and cannot exceed sales earned', async () => {
	const created = await call('createAffiliate', 'gbloodlocote', 'password123', 'usr_admin');
	assert.equal(created.ok, true);
	const affiliateId = created.data.id;
	await seedUser('usr_gb_buyer');
	await sql('UPDATE users SET referred_by_affiliate = ? WHERE id = ?', affiliateId, 'usr_gb_buyer');
	const now = Date.parse('2026-12-18T04:00:00Z');
	for (const [order, tier, price, expected] of [
		['pay_gb1', 't3', 3000, 300],
		['pay_gb2', 't2', 800, 80]
	]) {
		const commission = await call('creditAffiliateSale', 'usr_gb_buyer', tier, price, `frm_${order}`, order, now);
		assert.equal(commission, expected);
	}
	const req = await call('requestAffiliateWithdrawal', affiliateId, 200, '09171234567', now, 'GCASH', 'Jeziel Rualizo');
	assert.equal(req.ok, true);
	const row = await first('SELECT status, provider_order_no, sending_at FROM affiliate_withdrawals WHERE id = ?', req.data.id);
	assert.equal(row.status, 'PROCESSING', 'cashout is submitted automatically');
	assert.match(row.provider_order_no, /^PAYOUT_/);
	assert.equal(row.sending_at, null);

	const tooMuch = await call('requestAffiliateWithdrawal', affiliateId, 200, '09171234567', now, 'GCASH', 'Jeziel Rualizo');
	assert.equal(tooMuch.ok, false, 'cannot withdraw more than earned sales commission');
	assert.match(tooMuch.error, /Not enough earned balance|Minimum|Maximum|not available/i);

	const raw = JSON.stringify({ orderNo: row.provider_order_no, status: 'success' });
	const webhook = await call('webhook', raw, signWebhook(raw));
	assert.equal(webhook.status, 200);
	const settled = await first('SELECT status FROM affiliate_withdrawals WHERE id = ?', req.data.id);
	assert.equal(settled.status, 'SENT');
	const acct = await first('SELECT earned, held, lifetime_withdrawn FROM affiliate_accounts WHERE affiliate_id = ?', affiliateId);
	assert.equal(acct.earned, 180, 'only the withdrawal amount was deducted from sales commission');
	assert.equal(acct.held, 0);
	assert.equal(acct.lifetime_withdrawn, 195);
});
