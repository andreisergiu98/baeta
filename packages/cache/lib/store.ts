import DataLoader from 'dataloader';
import type { CacheClient } from '../sdk/client.ts';
import type { CacheCodec, CacheCodecs, CacheDecoders } from '../sdk/codec.ts';
import type { CacheKey } from '../sdk/key.ts';
import {
	decodeItemEntry,
	decodeQueryEntry,
	type QueryMetadata,
	encodeItemEntry,
	encodeQueryEntry,
} from './entry-format.ts';
import { assertValidRefType, type ItemRef } from './item.ts';
import { CacheKeys } from './key.ts';
import { logger } from './logger.ts';
import { DEFAULT_TTL_MS } from './options.ts';
import type { QueryTagWithArgs, QueryTagWithData, QueryTagWithIndexes } from './query.ts';
import { assertValidTtl } from './ttl.ts';
import { alignItemsWithRefs, arrayIsComplete, toArray } from './utils.ts';

declare const crypto: { randomUUID(): string };

export interface CacheStoreOptions<Item> {
	name: string;
	client: CacheClient;
	namespace?: string;
	revision?: string | number;
	ttlMs?: number;
	parse: (value: string) => Item;
	serialize: (item: Item) => string;
	getRef?: (source: Item) => ItemRef;
}

type QueryLookup = { cached: { data: unknown } | null; tokens: string[] | null };

const MAX_RESOLVE_MS = 60_000;

const corrupt = Symbol('corrupt');

type StoreValues<Item> = { item: Item; query: QueryMetadata; token: string };

const queryCodec: CacheCodec<QueryMetadata> = {
	decode: decodeQueryEntry,
	encode: encodeQueryEntry,
};

const tokenCodec: CacheCodec<string> = {
	decode: (value) => value,
	encode: (value) => value,
};

export class CacheStore<Item> {
	readonly keys: CacheKeys;

	protected readonly client: CacheClient;
	protected readonly ttlMs: number;
	protected readonly codecs: CacheCodecs<StoreValues<Item>>;
	protected readonly itemDecoders: CacheDecoders<{ item: Item | typeof corrupt }>;
	protected readonly getRef?: (source: Item) => ItemRef;

	constructor({
		name,
		client,
		namespace,
		revision,
		ttlMs,
		parse,
		serialize,
		getRef,
	}: CacheStoreOptions<Item>) {
		assertValidTtl(ttlMs, `cache "${name}"`);
		this.keys = new CacheKeys({ name, namespace, revision });
		this.client = client;
		this.getRef = getRef;
		this.ttlMs = ttlMs ?? DEFAULT_TTL_MS;
		this.codecs = {
			item: {
				decode: (value) => decodeItemEntry(value, parse),
				encode: (item) => encodeItemEntry(item, serialize),
			},
			query: queryCodec,
			token: tokenCodec,
		};
		this.itemDecoders = {
			item: { decode: (value) => decodeItemEntry(value, parse) ?? corrupt },
		};
	}

	protected loadItems = async (refs: ReadonlyArray<ItemRef>): Promise<Array<Item | null>> => {
		const keys = refs.map((ref) => this.keys.item(ref));
		const values = await this.client.get(keys, this.itemDecoders);
		const corruptKeys: CacheKey[] = [];
		const items = values.map((value, idx) => {
			if (value === corrupt) {
				corruptKeys.push(keys[idx]);
				return null;
			}
			return value;
		});
		await this.deleteCorruptItems(corruptKeys);
		return items;
	};

	protected async deleteCorruptItems(keys: CacheKey[]) {
		if (keys.length === 0) {
			return;
		}
		await this.client.del(keys).catch((err) => {
			logger.warn({
				type: 'parse-item',
				message: 'Failed to delete items that could not be parsed',
				error: err,
			});
		});
	}

	protected loader = new DataLoader<ItemRef, Item | null>(this.loadItems, {
		cache: false,
	});

	async get(ref: ItemRef): Promise<Item | null> {
		return await this.loader.load(ref);
	}

	async getMany(refs: ItemRef[]): Promise<Item[] | null> {
		const results = await Promise.all(refs.map((r) => this.get(r)));
		if (!arrayIsComplete(results)) {
			return null;
		}
		return results;
	}

	async getPartial(refs: ItemRef[]): Promise<Array<Item | null>> {
		return await Promise.all(refs.map((ref) => this.get(ref)));
	}

	async save(item: Item | Item[]) {
		return await this.client.save(this.getItemEntries(item), this.codecs, { ttlMs: this.ttlMs });
	}

	async saveIfNotExists(item: Item | Item[]) {
		return await this.client.save(this.getItemEntries(item), this.codecs, {
			ttlMs: this.ttlMs,
			disableOverwrite: true,
		});
	}

	async saveWithPrevious(item: Item | Item[]): Promise<Array<Item | null>> {
		return await this.client.saveWithPrevious(this.getItemEntries(item), this.codecs, {
			ttlMs: this.ttlMs,
		});
	}

	protected getItemEntries(item: Item | Item[]) {
		return toArray(item).map((value) => ({
			...this.keys.item(this.getRefWithFallback(value)),
			value,
		}));
	}

	async delete(ref: ItemRef | ItemRef[]) {
		await this.client.softDel(this.getItemKeysByRef(ref), { ttlMs: MAX_RESOLVE_MS });
	}

	async deleteWithPrevious(ref: ItemRef | ItemRef[]): Promise<Array<Item | null>> {
		return await this.client.softDelWithPrevious(this.getItemKeysByRef(ref), this.codecs, {
			ttlMs: MAX_RESOLVE_MS,
		});
	}

	protected getItemKeysByRef(ref: ItemRef | ItemRef[]) {
		return toArray(ref).map((r) => this.keys.item(r));
	}

	async getQuery(query: QueryTagWithArgs, ttlMs?: number): Promise<QueryLookup> {
		const tokenKeys = this.keys.tokens(query);
		const [metadata, ...tokens] = await this.client.get(
			[this.keys.query(query), ...tokenKeys],
			this.codecs,
		);
		if (metadata != null && tokensMatch(metadata.tokens, tokens)) {
			const cached = await this.getQueryData(metadata);
			if (cached != null) {
				return { cached, tokens: null };
			}
		}
		return { cached: null, tokens: await this.ensureQueryTokens(tokenKeys, tokens, ttlMs) };
	}

	protected async getQueryData(
		meta: QueryMetadata,
	): Promise<{ data: Item | null | Array<Item | null> } | null> {
		const items = await this.getMany(meta.refs.filter((ref) => ref != null));
		if (items == null) {
			return null;
		}
		const aligned = alignItemsWithRefs(meta.refs, items);
		return { data: meta.isList ? aligned : (aligned.at(0) ?? null) };
	}

	protected async ensureQueryTokens(
		keys: Array<CacheKey<'token'>>,
		tokens: Array<string | null>,
		ttlMs?: number,
	): Promise<string[] | null> {
		const missingKeys = keys.filter((_, i) => tokens[i] == null);
		if (missingKeys.length === 0) {
			return tokens as string[];
		}
		await this.client.save(
			missingKeys.map((key) => ({ ...key, value: crypto.randomUUID() })),
			this.codecs,
			{ ttlMs: this.getTokenTtl(ttlMs), disableOverwrite: true },
		);
		const created = await this.client.get(missingKeys, this.codecs);
		const complete: string[] = [];
		let createdIndex = 0;
		for (const token of tokens) {
			const value = token ?? created[createdIndex++];
			if (value == null) {
				return null;
			}
			complete.push(value);
		}
		return complete;
	}

	async saveQuery(query: QueryTagWithData<Item>, tokens: string[], ttlMs?: number): Promise<void> {
		const data = query.data;
		const queryKey = this.keys.query(query);
		const isList = Array.isArray(data);
		const nullableItems = isList ? data : [data];
		const items = nullableItems.filter((item) => item != null);
		await this.saveIfNotExists(items);
		const refs = nullableItems.map((item) =>
			item != null ? this.getRefWithFallback(item).toString() : null,
		);
		await Promise.all([
			this.client.save([{ ...queryKey, value: { refs, isList, tokens } }], this.codecs, {
				ttlMs: ttlMs ?? this.ttlMs,
			}),
			this.client.extend(this.keys.tokens(query), {
				ttlMs: this.getTokenTtl(ttlMs),
			}),
		]);
	}

	async deleteQueries(query: QueryTagWithIndexes): Promise<void> {
		await this.client.del(this.keys.invalidatedTokens(query));
	}

	protected getTokenTtl(ttlMs = this.ttlMs) {
		return ttlMs + MAX_RESOLVE_MS;
	}

	getRefWithFallback(root: Item): ItemRef {
		if (this.getRef) {
			return this.getRef(root);
		}
		if (root == null) {
			throw new Error('Object is null or undefined, cannot get ref');
		}
		if (typeof root === 'object' && 'id' in root) {
			assertValidRefType(root.id);
			return root.id.toString();
		}
		throw new Error('Object does not have id. Define "getRef" function in cache options');
	}
}

function tokensMatch(saved: string[], current: Array<string | null>) {
	return saved.length === current.length && saved.every((token, i) => token === current[i]);
}
