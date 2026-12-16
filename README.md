# GridFarm

A four-tier "farm" app: fixed daily output per tier, T+1 settlement, and a payout
queue that allows up to 3 withdrawals per Asia/Manila day between 11am and 11pm PH time.

This is a **demonstration build**. It is not a licensed financial product, and the
top-up screen is simulated — there is no payment provider wired in.

## Stack

| Layer | Choice |
|---|---|
| Framework | SvelteKit 3 (SSR) with Svelte 5 runes |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` |
| Components | `bits-ui` (headless) — one `Dialog` on the farm grid today |
| Runtime | Cloudflare Workers via `@sveltejs/adapter-cloudflare` |
| Database | Cloudflare D1 (SQLite) |
| Language | TypeScript, strict |

Cloudflare recommends Workers + static assets over Pages for new projects; the
adapter deploys a Worker that serves the SSR bundle and the client assets. If you
migrate to `cf` 1.0 later, `cf migrate` will convert `wrangler.jsonc`.

## The ladder

| Tier | Price | Per day | Rate | Term | Total | Slots |
|---|---|---|---|---|---|---|
| Sprout | ₱200 | ₱75 | 37.5% | 30 days | ₱2,250 | 3 |
| Grower | ₱800 | ₱225 | 28.1% | 60 days | ₱13,500 | 5 |
| Operator | ₱3,000 | ₱930 | 31% | 60 days | ₱55,800 | 5 |
| Elite | ₱12,000 | ₱4,200 | 35% | 60 days | ₱252,000 | 3 |

All money is stored as **integer pesos**. There are no floats anywhere in the
money path.

## Money rules that are enforced in code

- **Settlement lag.** Earnings accrue into `pending` and move to `available` on
  the next daily tick. This is why every tier's first cashable day is day two.
- **Withdrawal cap and window.** `requestWithdrawal` holds the amount out of
  `earned` into `held`. At most 3 withdrawals per Asia/Manila calendar day, and
  only between 11:00 and 23:00 Asia/Manila. Multiple open requests are allowed
  up to that daily cap. Outside the window the UI explains when cash-out reopens.
- **Fee** is 4% + ₱3, floored to whole pesos.
- **Payout destination locks** while any withdrawal is `REQUESTED` or
  `PROCESSING`; once it settles or is cancelled the GCash details can be edited again.
- **Guarded updates.** Every balance mutation is an `UPDATE ... WHERE <precondition>`
  followed by a `meta.changes === 1` check, so a lost race is a refusal rather
  than a negative balance.
- **Bonus stage 2 is cash only for Grower and above.** Sprout buyers receive the
  same ₱25 as upgrade credit, which is spend-only and never withdrawable.

## Local development

```bash
npm install
npm run db:migrate:local     # create tables in the local D1
npm run db:seed:local        # optional: admin@gridfarm.local / gridfarm123
npm run dev                  # vite dev on the Workers runtime
```

`npm run dev` runs SvelteKit inside workerd with the local D1 binding, so
`event.platform.env.DB` is available.

Type check and build:

```bash
npm run check
npm run build
```

## Deploy

```bash
wrangler login                          # or: export CLOUDFLARE_API_TOKEN=...
wrangler d1 create gridfarm             # copy the database_id
# put the id in wrangler.jsonc -> d1_databases[0].database_id
wrangler d1 migrations apply DB --remote
npm run deploy
```

Set the cron secret before pointing a scheduler at the tick:

```bash
wrangler secret put CRON_SECRET
```

## The daily tick

The adapter-generated Worker only exports `fetch`, so there is no `scheduled`
handler for a Cron Trigger. The tick is an authenticated endpoint instead:

```bash
curl -X POST https://<worker>/api/cron \
  -H 'Content-Type: application/json' \
  -H "x-cron-secret: $CRON_SECRET" \
  -d '{}'
```

`Content-Type: application/json` is required, not optional: SvelteKit rejects a
non-GET request that arrives with a form content type and no matching `Origin`
header, so a bare `curl -X POST` returns 403 before the handler runs.

It is safe to replay — `runDailyTick` claims `(day, kind)` in the `runs` table
before doing any work, so a second call on the same day is a no-op. Admins can
also run it from the admin payout desk on the separate Worker
`gridfarm-admin` (source in `admin/`), reachable only at
https://gridfarm-admin.kenstaana503.workers.dev.

## Routes

| Path | Purpose |
|---|---|
| `/` | Landing page with the ladder |
| `/register`, `/login` | Email + password (Turnstile protected) |
| `/dashboard` | Balances, daily output, active farms, next window |
| `/farm` | 16-slot farm grid; purchases create a GKAS GCash/QRPh checkout (15-minute expiry) |
| `/wallet` | Payout details (GCash number + account name), cash-out request, history, ledger |
| `/bonus` | The four welcome-bonus stages |
| `/api/cron` | Secret-guarded daily tick |
| `/api/webhooks/gkas` | GKAS webhook receiver (HMAC verified, raw requests logged) |

The admin payout desk is not hosted on the app domain or app Worker. It lives on
its own Worker (`admin/`, name `gridfarm-admin`), reachable only through its
`workers.dev` URL, and binds the same D1 database. Admin sessions are host-scoped
cookies on that host; non-admin logins are rejected there. The admin has the
payout queue (`/`), all withdrawal requests oldest-first (`/withdrawals`),
users with balances (`/users`), payments and raw webhook logs (`/payments`),
and dashboard popup settings (`/popup`); every list is paged 10 per page. The
dashboard popup is shown once per site load and uses fixed crop artwork that
cannot be changed from the admin. Apply `migrations/0005_popup.sql` and
`migrations/0006_gkas.sql`. The main site has no admin links or `/admin` route.

## Payments (GKAS B2B Gateway)

- **Farm checkout**: `/farm` buy creates a local `payment_orders` row and a GKAS Pay-In (`POST /api/v1/pay/order`, channel `GCASH`), then redirects to the returned `paymentUrl`. Pending orders expire locally after 15 minutes (`expireStaleOrders`); a late `success` webhook still settles.
- **Settlement**: two triggers, one authority. GKAS webhooks hit `/api/webhooks/gkas` on the Worker; signature `X-GKAS-Signature: sha256=<hmac>` is verified against `GKAS_API_KEY` over the raw body. Every request (valid or invalid) is stored in `payment_events`; body parsing uses JSON keys first with a regex fallback for `orderNo`/`status`. Additionally, every signed-in page GET runs a throttled return-check in `hooks.server.ts` (20s per order, max 3 orders) over the user's recent `PENDING`/`EXPIRED` orders, and the farm pending panel retries while visible. Both paths only trust `GET /order`: amount must match, the order is claimed `PENDING/EXPIRED → PAID`, then the slot is granted (`farms.payment_order_id` unique) and the order marked `FULFILLED`. If the slot filled in the meantime the paid amount is credited to `available`. `POST /api/cron` also sweeps recent unsettled orders across users (schedule it every 5 minutes; the daily tick stays idempotent). Order rows are kept as receipts and never deleted.
- **Payouts**: `/withdrawals` admin has **Send via GKAS** (`POST /api/v1/proxy/order`, amount = net, recipient `09...` GCash + account name saved on `/wallet`). Net must be ≥ ₱100; below that use manual send. Payout webhooks mark the withdrawal `SENT` and release the hold.
- **Egress relay**: Cloudflare Workers cannot call GKAS directly because GKAS IP-whitelists callers. `relay/server.mjs` runs on the whitelisted host, listens on `127.0.0.1:8788`, and is exposed via the Cloudflare Tunnel `gkas-relay.earnvalley.xyz` (zone configuration rule sets security level `essentially_off` for that host so Under Attack Mode doesn't challenge API traffic). It accepts only `/pay/order`, `/proxy/order`, `/order`, `/balance` with `Authorization: Bearer $RELAY_SECRET`.
  ```bash
  # relay env: /sec/root/.gkas-relay.env (GKAS_API_KEY, RELAY_SECRET, GKAS_BASE, PORT, CLOUDFLARE_TUNNEL_TOKEN)
  setsid nohup env $(grep -v '^CLOUDFLARE_TUNNEL_TOKEN=' /sec/root/.gkas-relay.env | xargs) node relay/server.mjs > /sec/root/gkas-relay.log 2>&1 < /dev/null &
  setsid nohup env CLOUDFLARE_TUNNEL_TOKEN=$(grep '^CLOUDFLARE_TUNNEL_TOKEN=' /sec/root/.gkas-relay.env | cut -d= -f2) cloudflared tunnel run --token "$CLOUDFLARE_TUNNEL_TOKEN" > /sec/root/cloudflared-gkas.log 2>&1 < /dev/null &
  ```
- **Secrets on both Workers (`gridfarm` and `gridfarm-admin`)**: `GKAS_API_KEY`, `GKAS_RELAY_SECRET`. Vars: `GKAS_RELAY_URL=https://gkas-relay.earnvalley.xyz`, `GKAS_WEBHOOK_URL=https://gridfarm.kenstaana503.workers.dev/api/webhooks/gkas` (workers.dev avoids Under Attack Mode on the apex).
- **Phone format**: GKAS accepts `09XXXXXXXXX`, `+639XXXXXXXXX`, and `639XXXXXXXXX` for pay-outs; the site stores and sends canonical `09XXXXXXXXX`.

## Security

- **Turnstile** (`src/lib/server/turnstile.ts`, `TurnstileWidget.svelte`) gates `/login` and `/register` with canonical server-side siteverify (action + hostname allowlist, fails closed). Production vars: `PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_HOSTNAMES`; secret: `TURNSTILE_SECRET`. No test-key bypass exists in code.
- **Arcis** (`@arcis/node/sveltekit`) runs in `src/hooks.server.ts`: security headers/CSP (Turnstile allowed), per-isolate rate limiting, and bot detection. `/api/cron` and static assets bypass page-level checks.
- **Distributed rate limits**: Cloudflare `ratelimits` bindings `RATE_LIMITER` (120/min/IP) and `AUTH_RATE_LIMITER` (15/min/IP on auth actions), plus D1 fixed-window counters in `rate_limits` for `/login` (10/10min per IP, 5/10min per email) and `/register` (5/10min per IP, 3/10min per email). Apply `migrations/0004_rate_limits.sql`.
- **Cloudflare zone**: Under Attack Mode (`security_level: under_attack`) can be enabled on `earnvalley.xyz` via the dashboard or zone settings API.
- **Source maps**: Vite `build.sourcemap: false` and `upload_source_maps: false` in both Worker configs.

## Known gaps

- No OTP. The phone number is normalised and unique, but not verified by SMS.
- GKAS pay-outs below ₱100 net cannot be sent through the API; use the manual
  mark-sent action for tiny withdrawals.
- `config.alias` in `vite.config.ts` is deprecated by SvelteKit 3 in favour of
  subpath imports. It still builds; the bundler needs the alias to resolve `#lib`
  because rolldown does not append `.ts` to package-import targets.
- PBKDF2 uses 25,000 iterations to stay inside Workers CPU budgets. Raise it on a
  paid plan — the iteration count is stored with each hash, so old rows keep
  verifying.
