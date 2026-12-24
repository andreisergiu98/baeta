import type { EncodedEntry } from '@baeta/cache/sdk';
import { DurableObject } from 'cloudflare:workers';
import { createActionsRequestHandler } from './actions-handler.ts';
import { actions } from './actions.ts';

const CLEANUP_INTERVAL_MS = 10_000;
const BATCH_PARAMS = 98; // max 100 bound params per query, keep 2 spare

function batchByParams<T>(items: T[], paramsPerItem: number): T[][] {
	const batchSize = Math.floor(BATCH_PARAMS / paramsPerItem);
	const batches: T[][] = [];
	for (let i = 0; i < items.length; i += batchSize) {
		batches.push(items.slice(i, i + batchSize));
	}
	return batches;
}

export class BaetaCache extends DurableObject {
	sql: SqlStorage;
	handler: (request: Request) => Promise<Response>;

	constructor(ctx: DurableObjectState, env: { [key: string]: unknown }) {
		super(ctx, env);
		this.sql = ctx.storage.sql;
		this.migrate();
		this.handler = createActionsRequestHandler(actions, {
			get: (args) => this.get(args.keys),
			save: (args) => this.save(args.entries, args.expiresAt, args.disableOverwrite),
			saveWithPrevious: (args) => this.saveWithPrevious(args.entries, args.expiresAt),
			del: (args) => this.del(args.keys),
			extend: (args) => this.extend(args.keys, args.expiresAt),
		});
	}

	private migrate() {
		this.sql.exec(`
			CREATE TABLE IF NOT EXISTS entries (
				key TEXT PRIMARY KEY,
				value TEXT NOT NULL,
				expires_at INTEGER NOT NULL
			) WITHOUT ROWID;
			CREATE INDEX IF NOT EXISTS idx_entries_expires ON entries(expires_at);
		`);
	}

	override async fetch(request: Request) {
		return await this.handler(request);
	}

	get(keys: string[]) {
		const results: (string | null)[] = [];
		for (const batch of batchByParams(keys, 1)) {
			const placeholders = batch.map(() => '?').join(',');
			const rows = this.sql.exec<{ key: string; value: string }>(
				`SELECT key, value FROM entries WHERE key IN (${placeholders}) AND expires_at > ?`,
				...batch,
				Date.now(),
			);
			const map = new Map<string, string>();
			for (const row of rows) {
				map.set(row.key, row.value);
			}
			for (const key of batch) {
				results.push(map.get(key) ?? null);
			}
		}
		return results;
	}

	async save(entries: EncodedEntry[], expiresAt: number, disableOverwrite: boolean) {
		if (disableOverwrite) {
			// Clean-up expired entries before inserting new ones so we don't ignore valid entries
			this.sql.exec(`DELETE FROM entries WHERE expires_at <= ?`, Date.now());
		}
		const verb = disableOverwrite ? 'INSERT OR IGNORE' : 'INSERT OR REPLACE';
		for (const batch of batchByParams(entries, 3)) {
			const placeholders = batch.map(() => '(?, ?, ?)').join(',');
			this.sql.exec(
				`${verb} INTO entries (key, value, expires_at) VALUES ${placeholders}`,
				...batch.flatMap(({ key, value }) => [key, value, expiresAt]),
			);
		}
		await this.ensureAlarm();
	}

	async saveWithPrevious(entries: EncodedEntry[], expiresAt: number) {
		const keys = entries.map(({ key }) => key);
		const currentValues = this.get(keys);
		for (const batch of batchByParams(entries, 3)) {
			const placeholders = batch.map(() => '(?, ?, ?)').join(',');
			this.sql.exec(
				`INSERT OR REPLACE INTO entries (key, value, expires_at) VALUES ${placeholders}`,
				...batch.flatMap(({ key, value }) => [key, value, expiresAt]),
			);
		}
		await this.ensureAlarm();
		return currentValues;
	}

	del(keys: string[]) {
		for (const batch of batchByParams(keys, 1)) {
			const placeholders = batch.map(() => '?').join(',');
			this.sql.exec(`DELETE FROM entries WHERE key IN (${placeholders})`, ...batch);
		}
	}

	extend(keys: string[], expiresAt: number) {
		for (const batch of batchByParams(keys, 1)) {
			const placeholders = batch.map(() => '?').join(',');
			this.sql.exec(
				`UPDATE entries SET expires_at = ? WHERE key IN (${placeholders}) AND expires_at > ?`,
				expiresAt,
				...batch,
				Date.now(),
			);
		}
	}

	override async alarm() {
		const now = Date.now();

		this.sql.exec('DELETE FROM entries WHERE expires_at <= ?', now);

		// re-schedule only if there's still data
		const { remaining } = this.sql
			.exec<{ remaining: number }>('SELECT EXISTS(SELECT 1 FROM entries) AS remaining')
			.one();

		if (remaining > 0) {
			await this.ctx.storage.setAlarm(Date.now() + CLEANUP_INTERVAL_MS);
		}
	}

	private async ensureAlarm() {
		if (!(await this.ctx.storage.getAlarm())) {
			await this.ctx.storage.setAlarm(Date.now() + CLEANUP_INTERVAL_MS);
		}
	}
}
