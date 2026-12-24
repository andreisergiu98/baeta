import { digest } from 'ohash/crypto';
import { logger } from './logger.ts';

export type QueryMetadata = { refs: Array<null | string>; isList: boolean; tokens: string[] };

const HASH_LENGTH = 22;

export function encodeItemEntry<Item>(item: Item, serialize: (item: Item) => string): string {
	const value = serialize(item);
	return `${digest(value).slice(0, HASH_LENGTH)}:${value}`;
}

export function decodeItemEntry<Item>(entry: string, parse: (value: string) => Item): Item | null {
	try {
		if (entry[HASH_LENGTH] !== ':') {
			throw new Error('Item entry has no hash');
		}
		return parse(entry.slice(HASH_LENGTH + 1));
	} catch (err) {
		logger.warn({
			type: 'parse-item',
			message: 'Failed to parse item, returning null',
			error: err,
		});
		return null;
	}
}

export function encodeQueryEntry(metadata: QueryMetadata): string {
	return JSON.stringify(metadata);
}

export function decodeQueryEntry(entry: string): QueryMetadata | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(entry);
	} catch (err) {
		logger.warn({
			type: 'parse-query-metadata',
			message: 'Failed to parse query metadata, treating as cache miss',
			error: err,
		});
		return null;
	}
	if (!isValidQueryMetadata(parsed)) {
		logger.warn({
			type: 'parse-query-metadata',
			message: 'Query metadata has invalid shape, treating as cache miss',
		});
		return null;
	}
	return parsed;
}

function isValidQueryMetadata(value: unknown): value is QueryMetadata {
	if (value == null || typeof value !== 'object') {
		return false;
	}
	const candidate = value as { refs?: unknown; isList?: unknown; tokens?: unknown };
	if (!Array.isArray(candidate.refs)) {
		return false;
	}
	if (typeof candidate.isList !== 'boolean') {
		return false;
	}
	if (
		!Array.isArray(candidate.tokens) ||
		!candidate.tokens.every((token) => typeof token === 'string')
	) {
		return false;
	}
	return candidate.refs.every((ref) => ref === null || typeof ref === 'string');
}
