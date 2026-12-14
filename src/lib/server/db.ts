/**
 * Small typed wrapper over the D1 binding.
 * Every helper takes the binding explicitly — no module-level mutable state,
 * no ambient request context. That keeps the money paths testable and safe
 * across concurrent requests in the same isolate.
 */

export type DB = D1Database;

export function first<T>(db: DB, sql: string, ...params: unknown[]): Promise<T | null> {
	return db
		.prepare(sql)
		.bind(...params)
		.first<T>();
}

export async function all<T>(db: DB, sql: string, ...params: unknown[]): Promise<T[]> {
	const res = await db
		.prepare(sql)
		.bind(...params)
		.all<T>();
	return (res.results ?? []) as T[];
}

export async function run(db: DB, sql: string, ...params: unknown[]): Promise<D1Result> {
	return db
		.prepare(sql)
		.bind(...params)
		.run();
}

/**
 * Runs a guarded UPDATE and reports whether it matched a row.
 * Money moves use this so a losing race is a refusal, never a negative balance.
 */
export async function guardedUpdate(db: DB, sql: string, ...params: unknown[]): Promise<boolean> {
	const res = await db
		.prepare(sql)
		.bind(...params)
		.run();
	return (res.meta?.changes ?? 0) === 1;
}

export function newId(prefix: string): string {
	return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

export async function recordLedger(
	db: DB,
	userId: string,
	kind: string,
	amount: number,
	ref: string | null,
	note: string | null = null
): Promise<D1Result> {
	return run(
		db,
		`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		newId('led'),
		userId,
		kind,
		amount,
		ref,
		note,
		Date.now()
	);
}
