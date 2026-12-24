import test from '@baeta/testing';
import { CacheClient, type CacheClientSaveOptions } from '../sdk/client.ts';
import type { CacheCodecs, CacheDecoders, CacheEntry, CacheResults } from '../sdk/codec.ts';
import { decodeValues, encodeEntries, encodeSoftDeletedEntries } from '../sdk/index.ts';
import type { CacheKey } from '../sdk/key.ts';

test('mock cache client', async (t) => {
	t.pass();
});

export class MockCacheClient extends CacheClient {
	values = new Map<string, string>();

	async get<Values, const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>>(
		keys: Keys,
		decoders: CacheDecoders<Values>,
	): Promise<CacheResults<Values, Keys>> {
		const values = keys.map(({ key }) => this.values.get(key));
		return decodeValues(keys, values, decoders);
	}

	async save<Values>(
		entries: ReadonlyArray<CacheEntry<Values>>,
		codecs: CacheCodecs<Values>,
		options: CacheClientSaveOptions,
	): Promise<void> {
		for (const { key, value } of encodeEntries(entries, codecs)) {
			if (options.disableOverwrite && this.values.has(key)) {
				continue;
			}
			this.values.set(key, value);
		}
	}

	async saveWithPrevious<Values, const Entries extends ReadonlyArray<CacheEntry<Values>>>(
		entries: Entries,
		codecs: CacheCodecs<Values>,
		options: CacheClientSaveOptions,
	): Promise<CacheResults<Values, Entries>> {
		const prev = await this.get<Values, ReadonlyArray<CacheKey<keyof Values & string>>>(
			entries,
			codecs,
		);
		await this.save(entries, codecs, { ttlMs: options.ttlMs });
		return prev as CacheResults<Values, Entries>;
	}

	async del(keys: ReadonlyArray<CacheKey>): Promise<void> {
		for (const { key } of keys) {
			this.values.delete(key);
		}
	}

	async softDel(keys: ReadonlyArray<CacheKey>): Promise<void> {
		for (const { key, value } of encodeSoftDeletedEntries(keys)) {
			this.values.set(key, value);
		}
	}

	async softDelWithPrevious<
		Values,
		const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>,
	>(keys: Keys, decoders: CacheDecoders<Values>): Promise<CacheResults<Values, Keys>> {
		const prev = await this.get(keys, decoders);
		await this.softDel(keys);
		return prev;
	}

	async extend(): Promise<void> {}

	flushItems() {
		this.flush(':item}:');
	}

	flushQueries() {
		this.flush(':q:');
	}

	flushTokens() {
		this.flush(':tok:');
	}

	corruptItems() {
		for (const key of this.values.keys()) {
			if (key.includes(':item}:')) {
				this.values.set(key, 'corrupted');
			}
		}
	}

	private flush(kind: string) {
		for (const key of this.values.keys()) {
			if (key.includes(kind)) {
				this.values.delete(key);
			}
		}
	}
}
