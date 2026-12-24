import { batchPipeline } from '@baeta/cache-redis-common';
import {
	CacheClient,
	type CacheClientOptions,
	type CacheClientSaveOptions,
	type CacheClientWriteOptions,
	type CacheCodecs,
	type CacheDecoders,
	type CacheEntry,
	type CacheKey,
	type CacheResults,
	decodeValues,
	doBatched,
	type EncodedEntry,
	encodeEntries,
	encodeSoftDeletedEntries,
} from '@baeta/cache/sdk';
import { Redis, type RedisConfigNodejs } from '@upstash/redis';

const MAX_PIPELINE_SIZE_LIMIT = 10 * 1024 * 1024; // 10MB
const MAX_PIPELINE_COMMAND_LIMIT = 50_000;
const MAX_COMMAND_KEYS_LIMIT = 50_000;

interface UpstashCacheClientOptions extends CacheClientOptions {
	/**
	 * Maximum total size of commands in a single pipeline batch. If the batch exceeds this size, it will be executed immediately.
	 * @defaultValue 10 * 1024 * 1024 (10MB)
	 */
	maxPipelineSizeLimit?: number;
	/**
	 * Maximum number of commands in a single pipeline batch. If the batch exceeds this number, it will be executed immediately.
	 * @defaultValue 50_000
	 */
	maxPipelineCommandLimit?: number;
	/**
	 * Maximum number of keys in a single command. If the number of keys exceeds this limit, multiple commands will be executed.
	 * @defaultValue 50_000
	 */
	maxCommandKeysLimit?: number;
}

export class UpstashCacheClient extends CacheClient {
	redis: Redis;
	protected maxPipelineSizeLimit: number;
	protected maxPipelineCommandLimit: number;
	protected maxCommandKeysLimit: number;

	constructor(
		redisOptions: Omit<RedisConfigNodejs, 'automaticDeserialization'>,
		options?: UpstashCacheClientOptions,
	) {
		super({
			namespace: options?.namespace,
			revision: options?.revision,
			ttlMs: options?.ttlMs,
		});
		const redis = new Redis({
			...redisOptions,
			automaticDeserialization: false,
		});
		this.redis = redis;
		this.maxPipelineSizeLimit = options?.maxPipelineSizeLimit ?? MAX_PIPELINE_SIZE_LIMIT;
		this.maxPipelineCommandLimit = options?.maxPipelineCommandLimit ?? MAX_PIPELINE_COMMAND_LIMIT;
		this.maxCommandKeysLimit = options?.maxCommandKeysLimit ?? MAX_COMMAND_KEYS_LIMIT;
	}

	async get<Values, const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>>(
		keys: Keys,
		decoders: CacheDecoders<Values>,
	): Promise<CacheResults<Values, Keys>> {
		const values: Array<string | null> = [];
		await doBatched(keys, this.maxCommandKeysLimit, async (batch) => {
			const batchValues = await this.redis.mget<Array<string | null>>(batch.map(({ key }) => key));
			for (const value of batchValues) {
				values.push(value);
			}
		});
		return decodeValues(keys, values, decoders);
	}

	async save<Values>(
		entries: ReadonlyArray<CacheEntry<Values>>,
		codecs: CacheCodecs<Values>,
		{ ttlMs, disableOverwrite = false }: CacheClientSaveOptions,
	): Promise<void> {
		await this.setValues(encodeEntries(entries, codecs), ttlMs, disableOverwrite);
	}

	async saveWithPrevious<Values, const Entries extends ReadonlyArray<CacheEntry<Values>>>(
		entries: Entries,
		codecs: CacheCodecs<Values>,
		{ ttlMs }: CacheClientWriteOptions,
	): Promise<CacheResults<Values, Entries>> {
		const previous = await this.swapValues(encodeEntries(entries, codecs), ttlMs);
		return decodeValues(entries, previous, codecs);
	}

	async softDel(keys: ReadonlyArray<CacheKey>, { ttlMs }: CacheClientWriteOptions): Promise<void> {
		await this.setValues(encodeSoftDeletedEntries(keys), ttlMs, false);
	}

	async softDelWithPrevious<
		Values,
		const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>,
	>(
		keys: Keys,
		decoders: CacheDecoders<Values>,
		{ ttlMs }: CacheClientWriteOptions,
	): Promise<CacheResults<Values, Keys>> {
		const previous = await this.swapValues(encodeSoftDeletedEntries(keys), ttlMs);
		return decodeValues(keys, previous, decoders);
	}

	async del(keys: ReadonlyArray<CacheKey>): Promise<void> {
		await doBatched(keys, this.maxCommandKeysLimit, async (batch) => {
			await this.redis.unlink(...batch.map(({ key }) => key));
		});
	}

	async extend(keys: ReadonlyArray<CacheKey>, { ttlMs }: CacheClientWriteOptions): Promise<void> {
		const expiresAt = Date.now() + ttlMs;
		await batchPipeline({
			makePipeline: () => this.redis.pipeline(),
			addCommand: (pipeline, { key }) => {
				pipeline.pexpireat(key, expiresAt);
			},
			executePipeline: async (pipeline) => {
				await pipeline.exec();
				return [];
			},
			estimateSize: ({ key }) => key.length,
			items: keys,
			maxBatchBytes: this.maxPipelineSizeLimit,
			maxBatchCount: this.maxPipelineCommandLimit,
		});
	}

	protected async setValues(entries: EncodedEntry[], ttlMs: number, disableOverwrite: boolean) {
		const expiresAt = Date.now() + ttlMs;
		await batchPipeline({
			makePipeline: () => this.redis.pipeline(),
			addCommand: (pipeline, entry) => {
				if (!disableOverwrite) {
					pipeline.set(entry.key, entry.value, { pxat: expiresAt });
				} else {
					pipeline.set(entry.key, entry.value, { pxat: expiresAt, nx: true });
				}
			},
			executePipeline: async (pipeline) => {
				await pipeline.exec();
				return [];
			},
			estimateSize: (entry) => {
				return entry.key.length + entry.value.length;
			},
			items: entries,
			maxBatchBytes: this.maxPipelineSizeLimit,
			maxBatchCount: this.maxPipelineCommandLimit,
		});
	}

	protected async swapValues(entries: EncodedEntry[], ttlMs: number) {
		const expiresAt = Date.now() + ttlMs;
		return await batchPipeline({
			makePipeline: () => this.redis.pipeline(),
			addCommand: (pipeline, entry) => {
				pipeline.set(entry.key, entry.value, { pxat: expiresAt, get: true });
			},
			executePipeline: async (pipeline) => await pipeline.exec<Array<string | null>>(),
			estimateSize: (entry) => {
				return entry.key.length + entry.value.length;
			},
			items: entries,
			maxBatchBytes: this.maxPipelineSizeLimit,
			maxBatchCount: this.maxPipelineCommandLimit,
		});
	}
}
