import type { CacheKey } from './key.ts';

export interface CacheDecoder<Value> {
	decode: (value: string) => Value | null;
}

export interface CacheCodec<Value> extends CacheDecoder<Value> {
	encode: (value: Value) => string;
}

/**
 * Decoders by key kind. `Values` maps each kind to the type of its values.
 */
export type CacheDecoders<Values> = { [Kind in keyof Values]: CacheDecoder<Values[Kind]> };

/**
 * Codecs by key kind. `Values` maps each kind to the type of its values.
 */
export type CacheCodecs<Values> = { [Kind in keyof Values]: CacheCodec<Values[Kind]> };

/**
 * A key and its value, typed by the kind of the key.
 */
export type CacheEntry<Values> = {
	[Kind in keyof Values & string]: CacheKey<Kind> & { value: Values[Kind] };
}[keyof Values & string];

/**
 * The values for a list of keys, in the same order. A missing entry is `null`.
 */
export type CacheResults<Values, Keys extends ReadonlyArray<CacheKey>> = {
	-readonly [Index in keyof Keys]: CacheValue<Values, Keys[Index]['kind']> | null;
};

type CacheValue<Values, Kind> = Kind extends keyof Values ? Values[Kind] : never;
