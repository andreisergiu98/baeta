import { digest } from 'ohash/crypto';
import { configure } from 'safe-stable-stringify';
import type { CacheKey } from '../sdk/key.ts';
import type { ItemRef } from './item.ts';
import { DEFAULT_NAMESPACE, DEFAULT_REVISION } from './options.ts';
import type { QueryArgs, QueryIndex, QueryTag, QueryTagWithIndexes } from './query.ts';

export interface CacheKeysOptions {
	name: string;
	namespace?: string;
	revision?: string | number;
}

const ITEM_FORMAT = 'f1';
const QUERY_FORMAT = 'f1';
const ALL_QUERIES_TOKEN = 'tok:all';
const UNFILTERED_QUERIES_TOKEN = 'tok:unfiltered';

const stringify = configure({ strict: true });

export class CacheKeys {
	private readonly itemPrefix: string;
	private readonly queryPrefix: string;
	private readonly revision: string | number;

	constructor({
		name,
		namespace = DEFAULT_NAMESPACE,
		revision = DEFAULT_REVISION,
	}: CacheKeysOptions) {
		this.itemPrefix = `${namespace}:{${name}:item}:${ITEM_FORMAT}:rev_${revision}:id:`;
		this.queryPrefix = `${namespace}:{${name}:query:`;
		this.revision = revision;
	}

	item(ref: ItemRef): CacheKey<'item'> {
		return { kind: 'item', key: `${this.itemPrefix}${ref}` };
	}

	query(query: QueryTag & { args: QueryArgs }): CacheKey<'query'> {
		const revision = `rev_${this.revision}_${query.revision ?? DEFAULT_REVISION}`;
		return {
			kind: 'query',
			key: this.queryKey(query, `${QUERY_FORMAT}:${revision}:q:${hash(query.args)}`),
		};
	}

	tokens(query: QueryTagWithIndexes): Array<CacheKey<'token'>> {
		const keys = [this.token(query, ALL_QUERIES_TOKEN), ...this.indexTokens(query)];
		if (query.indexes.every(([, value]) => value === null)) {
			keys.push(this.token(query, UNFILTERED_QUERIES_TOKEN));
		}
		return keys;
	}

	invalidatedTokens(query: QueryTagWithIndexes): Array<CacheKey<'token'>> {
		if (query.indexes.length === 0) {
			return [this.token(query, ALL_QUERIES_TOKEN)];
		}
		return [this.token(query, UNFILTERED_QUERIES_TOKEN), ...this.indexTokens(query)];
	}

	private indexTokens(query: QueryTagWithIndexes): Array<CacheKey<'token'>> {
		return query.indexes.map((index) => this.token(query, `tok:${hash(index)}`));
	}

	private token(query: QueryTag, id: string): CacheKey<'token'> {
		return { kind: 'token', key: this.queryKey(query, id) };
	}

	private queryKey(query: QueryTag, id: string): string {
		return `${this.queryPrefix}${query.name}}:${id}`;
	}
}

function hash(value: QueryArgs | QueryIndex): string {
	return digest(stringify(value));
}
