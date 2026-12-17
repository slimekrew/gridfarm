import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER_BIN = path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js');
const BROWSER_UA =
	'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function freePort() {
	return new Promise((resolve, reject) => {
		const srv = net.createServer();
		srv.on('error', reject);
		srv.listen(0, '127.0.0.1', () => {
			const { port } = srv.address();
			srv.close(() => resolve(port));
		});
	});
}

/** Fake GKAS egress relay returning a known payment URL for /pay/order. */
function startRelay(port) {
	let counter = 0;
	const server = http.createServer((req, res) => {
		const url = new URL(req.url, 'http://127.0.0.1');
		const send = (body) => {
			res.writeHead(200, { 'content-type': 'application/json' });
			res.end(JSON.stringify(body));
		};
		if (req.method === 'POST' && url.pathname === '/pay/order') {
			const orderNo = `PAYIN_INT_${++counter}`;
			send({
				success: true,
				data: {
					orderNo,
					paymentUrl: `https://pay.example/checkout/${orderNo}`,
					status: 'PENDING'
				}
			});
			return;
		}
		// GET /order for the pending pay-in checkout is still awaiting payment.
		send({ success: true, data: { orderNo: url.searchParams.get('orderNo') ?? 'X', status: 'pending', grossAmount: 200 } });
	});
	return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

function runWrangler(args) {
	const result = spawnSync(process.execPath, [WRANGLER_BIN, ...args], {
		cwd: ROOT,
		encoding: 'utf8',
		env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }
	});
	if (result.status !== 0) {
		throw new Error(`wrangler ${args.join(' ')} failed:\n${result.stdout}\n${result.stderr}`);
	}
	return result;
}

async function waitForServer(port, child) {
	const deadline = Date.now() + 90_000;
	while (Date.now() < deadline) {
		if (child.exitCode !== null) throw new Error(`wrangler dev exited early with ${child.exitCode}`);
		try {
			const res = await fetch(`http://127.0.0.1:${port}/login`, {
				headers: { 'user-agent': BROWSER_UA }
			});
			if (res.status === 200) return;
		} catch {
			// not listening yet
		}
		await new Promise((r) => setTimeout(r, 400));
	}
	throw new Error('timed out waiting for wrangler dev');
}

test(
	'farm pay action redirects (303) and the JSON action returns a redirect location',
	{ timeout: 150_000 },
	async () => {
		const persist = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-int-'));
		const relayPort = await freePort();
		const appPort = await freePort();
		const relay = await startRelay(relayPort);
		let child;

		try {
			runWrangler(['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', persist]);
			runWrangler([
				'd1',
				'execute',
				'DB',
				'--local',
				'--persist-to',
				persist,
				'--command',
				`INSERT INTO users (id,email,phone,password_hash,salt,is_admin,created_at,active_days,referral_code)
				 VALUES ('usr_int','int@test.local','unset:usr_int','x','x',0,1,1,'EVINT001'),
				        ('usr_int2','int2@test.local','unset:usr_int2','x','x',0,1,1,'EVINT002'),
				        ('usr_int3','int3@test.local','unset:usr_int3','x','x',0,1,1,'EVINT003');
				 INSERT INTO accounts (user_id,available,pending,held,upgrade_credit,earned)
				 VALUES ('usr_int',0,0,0,0,0),('usr_int2',0,0,0,0,0),('usr_int3',0,0,0,0,0);
				 INSERT INTO sessions (id,user_id,created_at,expires_at)
				 VALUES ('sessint1','usr_int',1,9999999999999),
				        ('sessint2','usr_int2',1,9999999999999),
				        ('sessint3','usr_int3',1,9999999999999);`
			]);

			child = spawn(
				process.execPath,
				[
					WRANGLER_BIN,
					'dev',
					'--local',
					'--ip',
					'127.0.0.1',
					'--port',
					String(appPort),
					'--persist-to',
					persist,
					'--var',
					`GKAS_RELAY_URL:http://127.0.0.1:${relayPort}`,
					'--var',
					'GKAS_RELAY_SECRET:test-relay-secret',
					'--var',
					'GKAS_API_KEY:test-gkas-api-key'
				],
				{
					cwd: ROOT,
					detached: true,
					stdio: ['ignore', 'pipe', 'pipe'],
					env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }
				}
			);
			let logs = '';
			child.stdout.on('data', (d) => (logs += d.toString()));
			child.stderr.on('data', (d) => (logs += d.toString()));

			await waitForServer(appPort, child);

			const base = `http://127.0.0.1:${appPort}`;
			const expected = 'https://pay.example/checkout/PAYIN_INT_1';
			const expectedSecond = 'https://pay.example/checkout/PAYIN_INT_2';

			// 1. Native form POST (the no-JS fallback): SvelteKit must answer 303 -> GKAS URL.
			const native = await fetch(`${base}/farm?/buy`, {
				method: 'POST',
				redirect: 'manual',
				headers: {
					origin: base,
					cookie: 'gf_session=sessint1',
					'content-type': 'application/x-www-form-urlencoded',
					accept: 'text/html,application/xhtml+xml',
					'user-agent': BROWSER_UA
				},
				body: 'tier=t1'
			});
			assert.equal(native.status, 303, `native action must redirect; logs:\n${logs.slice(-2000)}`);
			assert.equal(native.headers.get('location'), expected);

			// 2. JSON action POST (what the dialog's fetch handler sends):
			//    returns { type: 'redirect', location } and the client navigates to it.
			const jsonAction = await fetch(`${base}/farm?/buy`, {
				method: 'POST',
				headers: {
					origin: base,
					cookie: 'gf_session=sessint2',
					'content-type': 'application/x-www-form-urlencoded',
					accept: 'application/json',
					'x-sveltekit-action': 'true',
					'user-agent': BROWSER_UA
				},
				body: 'tier=t1'
			});
			const jsonBody = await jsonAction.text();
			assert.equal(jsonAction.status, 200, `${jsonBody}\n${logs.slice(-3000)}`);
			const payload = JSON.parse(jsonBody);
			assert.equal(payload.type, 'redirect');
			assert.equal(payload.location, expectedSecond);

			// 2b. Authenticated page load still renders (background return-check uses waitUntil).
			const page = await fetch(`${base}/farm`, {
				headers: { cookie: 'gf_session=sessint1', 'user-agent': BROWSER_UA }
			});
			assert.equal(page.status, 200, `authenticated /farm must render; logs:\n${logs.slice(-1500)}`);

			// 3. Unknown tier returns a failure payload (so the dialog re-enables the button).
			const failure = await fetch(`${base}/farm?/buy`, {
				method: 'POST',
				headers: {
					origin: base,
					cookie: 'gf_session=sessint3',
					'content-type': 'application/x-www-form-urlencoded',
					accept: 'application/json',
					'x-sveltekit-action': 'true',
					'user-agent': BROWSER_UA
				},
				body: 'tier=nope'
			});
			const failurePayload = await failure.json();
			assert.equal(failurePayload.type, 'failure');

			// 4. A second purchase attempt while the first order is still pending is blocked
			//    with a failure payload (the dialog shows the error as a toast).
			const blocked = await fetch(`${base}/farm?/buy`, {
				method: 'POST',
				headers: {
					origin: base,
					cookie: 'gf_session=sessint1',
					'content-type': 'application/x-www-form-urlencoded',
					accept: 'application/json',
					'x-sveltekit-action': 'true',
					'user-agent': BROWSER_UA
				},
				body: 'tier=t1'
			});
			const blockedPayload = await blocked.json();
			assert.equal(blockedPayload.type, 'failure');
			assert.match(JSON.stringify(blockedPayload.data), /pending payment/i);
		} finally {
			if (child?.pid) {
				try {
					process.kill(-child.pid, 'SIGTERM');
				} catch {
					// already gone
				}
			}
			await new Promise((resolve) => relay.close(resolve));
			fs.rmSync(persist, { recursive: true, force: true });
		}
	}
);
