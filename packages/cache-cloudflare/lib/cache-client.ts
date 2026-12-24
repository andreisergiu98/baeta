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
	encodeEntries,
	encodeSoftDeletedEntries,
} from '@baeta/cache/sdk';
import { type ActionClientMap, buildClient } from './actions-client.ts';
import { actions } from './actions.ts';

export class CloudflareCacheClient extends CacheClient {
	client: ActionClientMap<typeof actions>;

	constructor(durableObject: DurableObjectNamespace, options?: CacheClientOptions) {
		super(options);
		this.client = buildClient(durableObject, actions);
	}

	async get<Values, const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>>(
		keys: Keys,
		decoders: CacheDecoders<Values>,
	): Promise<CacheResults<Values, Keys>> {
		if (keys.length === 0) {
			return [] as CacheResults<Values, Keys>;
		}
		const values = await this.client.get({ keys: toRawKeys(keys) });
		return decodeValues(keys, values, decoders);
	}

	async save<Values>(
		entries: ReadonlyArray<CacheEntry<Values>>,
		codecs: CacheCodecs<Values>,
		{ ttlMs, disableOverwrite = false }: CacheClientSaveOptions,
	): Promise<void> {
		if (entries.length === 0) {
			return;
		}
		const expiresAt = Date.now() + ttlMs;
		await this.client.save({
			entries: encodeEntries(entries, codecs),
			expiresAt,
			disableOverwrite,
		});
	}

	async saveWithPrevious<Values, const Entries extends ReadonlyArray<CacheEntry<Values>>>(
		entries: Entries,
		codecs: CacheCodecs<Values>,
		{ ttlMs }: CacheClientWriteOptions,
	): Promise<CacheResults<Values, Entries>> {
		if (entries.length === 0) {
			return [] as CacheResults<Values, Entries>;
		}
		const expiresAt = Date.now() + ttlMs;
		const previous = await this.client.saveWithPrevious({
			entries: encodeEntries(entries, codecs),
			expiresAt,
		});
		return decodeValues(entries, previous, codecs);
	}

	async softDel(keys: ReadonlyArray<CacheKey>, { ttlMs }: CacheClientWriteOptions): Promise<void> {
		if (keys.length === 0) {
			return;
		}
		await this.client.save({
			entries: encodeSoftDeletedEntries(keys),
			expiresAt: Date.now() + ttlMs,
			disableOverwrite: false,
		});
	}

	async softDelWithPrevious<
		Values,
		const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>,
	>(
		keys: Keys,
		decoders: CacheDecoders<Values>,
		{ ttlMs }: CacheClientWriteOptions,
	): Promise<CacheResults<Values, Keys>> {
		if (keys.length === 0) {
			return [] as CacheResults<Values, Keys>;
		}
		const previous = await this.client.saveWithPrevious({
			entries: encodeSoftDeletedEntries(keys),
			expiresAt: Date.now() + ttlMs,
		});
		return decodeValues(keys, previous, decoders);
	}

	async del(keys: ReadonlyArray<CacheKey>): Promise<void> {
		if (keys.length === 0) {
			return;
		}
		await this.client.del({ keys: toRawKeys(keys) });
	}

	async extend(keys: ReadonlyArray<CacheKey>, { ttlMs }: CacheClientWriteOptions): Promise<void> {
		if (keys.length === 0) {
			return;
		}
		await this.client.extend({ keys: toRawKeys(keys), expiresAt: Date.now() + ttlMs });
	}
}

function toRawKeys(keys: ReadonlyArray<CacheKey>): string[] {
	return keys.map(({ key }) => key);
}
