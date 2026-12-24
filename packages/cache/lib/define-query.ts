import { logger } from './logger.ts';
import type {
	IndexedQueryArgs,
	ItemFromQueryResult,
	QueryArgs,
	QueryArgsIndexes,
	QueryHandle,
	QueryHelpers,
	QueryHelpersWithIndexes,
	QueryIndex,
	QueryOptions,
	QueryResult,
	QueryTag,
} from './query.ts';
import type { CacheStore } from './store.ts';
import { assertValidTtl } from './ttl.ts';
import { toArray } from './utils.ts';

export type QueryFactory<
	Result extends QueryResult<Item>,
	Args extends QueryArgs,
	Indexes extends QueryArgsIndexes<Args, Indexes>,
	Item = ItemFromQueryResult<Result>,
> = (store: CacheStore<Item>, name: string) => QueryHandle<Result, Args, Indexes, Item>;

export type QueryMethod<T extends QueryFactory<any, any, any>> =
	T extends QueryFactory<infer Result, infer Args, any, any>
		? (args: Args) => Promise<Result>
		: never;

export type QueryDefinitionMap<Item> = Record<
	string,
	QueryFactory<QueryResult<Item>, any, any, Item>
>;

export type QueryMethodMap<Definitions extends QueryDefinitionMap<any>> = {
	[K in keyof Definitions]: QueryMethod<Definitions[K]>;
};

export function defineQuery<
	Result extends QueryResult<Item>,
	Args extends QueryArgs = Record<string, never>,
	Indexes extends QueryArgsIndexes<Args, Indexes> = Record<string, never>,
	Item = ItemFromQueryResult<Result>,
>(options: QueryOptions<Result, Args, Indexes, Item>): QueryFactory<Result, Args, Indexes, Item> {
	return (store: CacheStore<Item>, name: string) => {
		const tag: QueryTag = {
			name,
			revision: options.revision,
		};

		assertValidTtl(options.ttlMs, `query "${name}"`);

		const call = async (args: Args): Promise<Result> => {
			const query = { ...tag, args, indexes: buildIndexes(args, options.indexArgsBy) };

			const { cached, tokens } = await store.getQuery(query, options.ttlMs).catch((err) => {
				logger.error({
					type: 'query-cache',
					message: `Failed to get query result for ${name}. Proceeding without caching.`,
					error: err,
				});
				return { cached: null, tokens: null };
			});

			if (cached != null) {
				return cached.data as Result;
			}

			const data = await options.resolve(args);

			if (tokens == null) {
				return data;
			}

			await store.saveQuery({ ...query, data }, tokens, options.ttlMs).catch((err) => {
				logger.error({
					type: 'query-cache',
					message: `Failed to save query result for ${name}. Proceeding without caching.`,
					error: err,
				});
			});

			return data;
		};

		const invalidateAll = async () => {
			await store.deleteQueries({
				...tag,
				indexes: [],
			});
		};

		const invalidateByArgs = async (
			args: Partial<IndexedQueryArgs<Args, Indexes>> | Partial<IndexedQueryArgs<Args, Indexes>>[],
		) => {
			await Promise.all(
				toArray(args).map((args) =>
					store.deleteQueries({
						...tag,
						indexes: buildIndexes(args, options.indexArgsBy),
					}),
				),
			);
		};

		const helpers: QueryHelpersWithIndexes<Args, Indexes> = {
			invalidateAll,
			invalidateByArgs,
		};

		const hooks = {
			onUpdate: hookWithHelpers(helpers as QueryHelpers<Args, Indexes>, options.onUpdate),
			onInsert: hookWithHelpers(helpers as QueryHelpers<Args, Indexes>, options.onInsert),
			onDelete: hookWithHelpers(helpers as QueryHelpers<Args, Indexes>, options.onDelete),
		};

		return {
			call,
			tag,
			helpers,
			hooks,
		};
	};
}

function hookWithHelpers<Helpers, Args>(
	helpers: Helpers,
	hook?: (args: Args, helpers: Helpers) => void | Promise<void>,
) {
	if (!hook) {
		return undefined;
	}
	const hookWithHelpers = async (args: Args) => {
		await hook(args, helpers);
	};
	return hookWithHelpers;
}

function buildIndexes<Args extends QueryArgs, Indexes extends QueryArgsIndexes<Args, Indexes>>(
	args: Partial<Args>,
	indexArgsBy?: Indexes,
): QueryIndex[] {
	if (!indexArgsBy) {
		return [];
	}
	const indexes: QueryIndex[] = [];
	for (const key in indexArgsBy) {
		if (!Object.hasOwn(args, key)) {
			continue;
		}
		const value = args[key];
		if (value === undefined) {
			continue;
		}
		if (
			typeof value !== 'string' &&
			typeof value !== 'number' &&
			typeof value !== 'boolean' &&
			value !== null
		) {
			throw new TypeError(
				`Cache index '${key}' must be a primitive (string, number, boolean, or null) but received ${
					Array.isArray(value) ? 'array' : typeof value
				}.`,
			);
		}
		indexes.push([key, value]);
	}
	return indexes;
}
