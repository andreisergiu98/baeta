import type { CacheCodecs, CacheDecoders, CacheEntry, CacheResults } from './codec.ts';
import type { CacheKey } from './key.ts';

const SOFT_DELETED_VALUE = '__baeta_deleted__';

export interface EncodedEntry {
	key: string;
	value: string;
}

export function encodeEntries<Values>(
	entries: ReadonlyArray<CacheEntry<Values>>,
	codecs: CacheCodecs<Values>,
): EncodedEntry[] {
	return entries.map(({ kind, key, value }) => ({ key, value: codecs[kind].encode(value) }));
}

export function encodeSoftDeletedEntries(keys: ReadonlyArray<CacheKey>): EncodedEntry[] {
	return keys.map(({ key }) => ({ key, value: SOFT_DELETED_VALUE }));
}

/**
 * Decodes stored values by the kind of their key. Missing and soft-deleted values become `null`.
 */
export function decodeValues<
	Values,
	const Keys extends ReadonlyArray<CacheKey<keyof Values & string>>,
>(
	keys: Keys,
	values: ReadonlyArray<string | null | undefined>,
	decoders: CacheDecoders<Values>,
): CacheResults<Values, Keys> {
	return keys.map(({ kind }, idx) => {
		const value = values[idx];
		if (value == null || value === SOFT_DELETED_VALUE) {
			return null;
		}
		return decoders[kind].decode(value);
	}) as CacheResults<Values, Keys>;
}
