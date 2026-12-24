import type { CacheCodecs, CacheDecoders, CacheEntry, CacheResults } from './codec.ts';
import type { CacheKey } from './key.ts';

export interface CacheClientOptions {
	/**
	 * Revision for cache invalidation, such as a number or a commit hash.
	 * Changing it will invalidate all existing cache entries for this store.
	 * @defaultValue "default"
	 */
	revision?: string | number;
	/**
	 * Time-to-live in milliseconds
	 * @defaultValue 3_600_000 (1 hour)
	 */
	ttlMs?: number;
	/**
	 *  Optional namespace to prefix all cache keys
	 *  @defaultValue "baeta"
	 */
	namespace?: string;
}

export interface CacheClientWriteOptions {
	/**
	 * Time-to-live in milliseconds for the written entries.
	 */
	ttlMs: number;
}

export interface CacheClientSaveOptions extends CacheClientWriteOptions {
	/**
	 * If true, the save operation will not overwrite existing cache entries. Instead, it will only save entries that do not already exist in the cache.
	 * @defaultValue false
	 */
	disableOverwrite?: boolean;
}

/**
 * Storage adapter for the cache. Every method accepts an empty list and does nothing for it.
 */
export abstract class CacheClient {
	options?: CacheClientOptions;

	constructor(options?: CacheClientOptions) {
		this.options = options;
	}

	/**
	 * Reads entries. Results are in the order of `keys`, with `null` for missing and soft-deleted entries.
	 */
	abstract get<Values, const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>>(
		keys: Keys,
		decoders: CacheDecoders<Values>,
	): Promise<CacheResults<Values, Keys>>;

	/**
	 * Saves entries. With `disableOverwrite`, soft-deleted entries count as existing and are kept.
	 */
	abstract save<Values>(
		entries: ReadonlyArray<CacheEntry<Values>>,
		codecs: CacheCodecs<Values>,
		options: CacheClientSaveOptions,
	): Promise<void>;

	/**
	 * Saves entries and returns the values they replaced, as `get` would have. Each read and write must be atomic.
	 */
	abstract saveWithPrevious<Values, const Entries extends ReadonlyArray<CacheEntry<Values>>>(
		entries: Entries,
		codecs: CacheCodecs<Values>,
		options: CacheClientWriteOptions,
	): Promise<CacheResults<Values, Entries>>;

	/**
	 * Deletes entries, including soft-deleted ones.
	 */
	abstract del(keys: ReadonlyArray<CacheKey>): Promise<void>;

	/**
	 * Hides entries from reads and blocks saves with `disableOverwrite` until `ttlMs` ends, even for missing keys.
	 */
	abstract softDel(keys: ReadonlyArray<CacheKey>, options: CacheClientWriteOptions): Promise<void>;

	/**
	 * Soft-deletes entries and returns the values they replaced, as `get` would have. Each read and write must be atomic.
	 */
	abstract softDelWithPrevious<
		Values,
		const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>,
	>(
		keys: Keys,
		decoders: CacheDecoders<Values>,
		options: CacheClientWriteOptions,
	): Promise<CacheResults<Values, Keys>>;

	/**
	 * Sets a new TTL on existing entries. Missing keys are ignored.
	 */
	abstract extend(keys: ReadonlyArray<CacheKey>, options: CacheClientWriteOptions): Promise<void>;
}
