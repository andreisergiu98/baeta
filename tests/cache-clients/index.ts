import { createCache, defineQuery } from '@baeta/cache';
import type { CacheClient, CacheCodecs, CacheKey } from '@baeta/cache/sdk';
import { randomUUID, sleep, type TestFn } from '@baeta/testing';

const TTL_MS = 10_000;
const SHORT_TTL_MS = 500;
const SHORT_TTL_DELAY_MS = SHORT_TTL_MS + 100;

type TestItem = { id: string; name: string };
type Post = { id: string; authorId: string };

type TestValues = { item: TestItem; token: string };

function itemKey(id: string): CacheKey<'item'> {
	return { kind: 'item', key: `t:{s:item}:f1:rev_1:id:${id}` };
}

const codecs: CacheCodecs<TestValues> = {
	item: {
		encode: (value) => JSON.stringify(value),
		decode: (value) => JSON.parse(value) as TestItem,
	},
	token: {
		encode: (value) => value,
		decode: (value) => value,
	},
};

function mockItem(data?: Partial<TestItem>): TestItem {
	return {
		id: data?.id ?? randomUUID(),
		name: data?.name ?? 'Test Item',
	};
}

function mockItems(count = 10): {
	values: TestItem[];
	keys: Array<CacheKey<'item'>>;
	entries: Array<CacheKey<'item'> & { value: TestItem }>;
} {
	const values = Array.from({ length: count }, () => mockItem());
	return {
		values,
		keys: values.map((item) => itemKey(item.id)),
		entries: values.map((item) => ({ ...itemKey(item.id), value: item })),
	};
}

export function runTestsForClient(
	createClient: () => Promise<CacheClient>,
	test: TestFn,
	name: string,
) {
	test(`${name} get returns empty array for empty keys`, async (t) => {
		const client = await createClient();
		const results = await client.get([], codecs);
		t.deepEqual(results, []);
	});

	test(`${name} save with empty array is a no-op`, async (t) => {
		const client = await createClient();
		await client.save([], codecs, { ttlMs: TTL_MS });
		t.pass();
	});

	test(`${name} saveWithPrevious returns empty array for empty items`, async (t) => {
		const client = await createClient();
		const results = await client.saveWithPrevious([], codecs, { ttlMs: TTL_MS });
		t.deepEqual(results, []);
	});

	test(`${name} del with empty array is a no-op`, async (t) => {
		const client = await createClient();
		await client.del([]);
		t.pass();
	});

	test(`${name} extend with empty array is a no-op`, async (t) => {
		const client = await createClient();
		await client.extend([], { ttlMs: TTL_MS });
		t.pass();
	});

	test(`${name} save and get round-trip`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems();
		await client.save(entries, codecs, { ttlMs: TTL_MS });
		const results = await client.get(keys, codecs);
		t.deepEqual(results, values);
	});

	test(`${name} get decodes each key by its kind`, async (t) => {
		const client = await createClient();
		const item = mockItem();
		const key = itemKey(item.id);
		const tokenKey: CacheKey<'token'> = { kind: 'token', key: `t:{s:query:q}:tok:${item.id}` };
		await client.save(
			[
				{ ...key, value: item },
				{ ...tokenKey, value: 'token' },
			],
			codecs,
			{ ttlMs: TTL_MS },
		);
		const [token, cached] = await client.get([tokenKey, key], codecs);
		t.is(token, 'token');
		t.deepEqual(cached, item);
	});

	test(`${name} get returns nulls for missing keys`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems();
		await client.save(entries, codecs, { ttlMs: TTL_MS });
		const results = await client.get(
			[...keys, itemKey(randomUUID()), itemKey(randomUUID())],
			codecs,
		);
		t.deepEqual(results, [...values, null, null]);
	});

	test(`${name} del removes items`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems(4);
		await client.save(entries, codecs, { ttlMs: TTL_MS });
		await client.del(keys.slice(0, 2));
		const results = await client.get(keys, codecs);
		t.deepEqual(results, [null, null, ...values.slice(2)]);
	});

	test(`${name} softDel with empty array is a no-op`, async (t) => {
		const client = await createClient();
		await client.softDel([], { ttlMs: TTL_MS });
		t.deepEqual(await client.softDelWithPrevious([], codecs, { ttlMs: TTL_MS }), []);
	});

	test(`${name} softDel hides items`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems(4);
		await client.save(entries, codecs, { ttlMs: TTL_MS });
		await client.softDel(keys.slice(0, 2), { ttlMs: TTL_MS });
		const results = await client.get(keys, codecs);
		t.deepEqual(results, [null, null, ...values.slice(2)]);
	});

	test(`${name} softDel blocks saves that don't overwrite`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems(2);
		await client.softDel(keys.slice(0, 1), { ttlMs: TTL_MS });
		await client.save(entries, codecs, { ttlMs: TTL_MS, disableOverwrite: true });
		t.deepEqual(await client.get(keys, codecs), [null, values[1]]);
		await client.save(entries, codecs, { ttlMs: TTL_MS });
		t.deepEqual(await client.get(keys, codecs), values);
	});

	test(`${name} softDelWithPrevious returns previous values`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems(3);
		await client.save(entries.slice(0, 2), codecs, { ttlMs: TTL_MS });
		const previous = await client.softDelWithPrevious(keys, codecs, { ttlMs: TTL_MS });
		t.deepEqual(previous, [values[0], values[1], null]);
		t.deepEqual(await client.get(keys, codecs), [null, null, null]);
	});

	test(`${name} soft deleted entries have no previous value`, async (t) => {
		const client = await createClient();
		const { keys, entries } = mockItems(2);
		await client.softDel(keys, { ttlMs: TTL_MS });
		t.deepEqual(await client.softDelWithPrevious(keys, codecs, { ttlMs: TTL_MS }), [null, null]);
		t.deepEqual(await client.saveWithPrevious(entries, codecs, { ttlMs: TTL_MS }), [null, null]);
	});

	test.serial(`${name} soft deleted entries can be saved again after TTL`, async (t) => {
		const client = await createClient();
		const item = mockItem();
		const key = itemKey(item.id);
		const delay = sleep(SHORT_TTL_DELAY_MS);
		await client.softDel([key], { ttlMs: SHORT_TTL_MS });
		await delay;
		await client.save([{ ...key, value: item }], codecs, { ttlMs: TTL_MS, disableOverwrite: true });
		t.deepEqual(await client.get([key], codecs), [item]);
	});

	test.serial(`${name} items expire after TTL`, async (t) => {
		const client = await createClient();
		const item = mockItem();
		const key = itemKey(item.id);

		const delay = sleep(SHORT_TTL_DELAY_MS);

		await client.save([{ ...key, value: item }], codecs, { ttlMs: SHORT_TTL_MS });
		const items = await client.get([key], codecs);
		t.deepEqual(items, [item]);

		await delay;

		const expired = await client.get([key], codecs);
		t.deepEqual(expired, [null]);
	});

	test.serial(`${name} re-saving items extends TTL`, async (t) => {
		const client = await createClient();
		const ttlMs = SHORT_TTL_MS;
		const item = mockItem();
		const key = itemKey(item.id);

		const delay = sleep(SHORT_TTL_DELAY_MS);
		await client.save([{ ...key, value: item }], codecs, { ttlMs });

		await sleep(SHORT_TTL_MS / 2);
		await client.save([{ ...key, value: item }], codecs, { ttlMs });
		await delay;

		const results = await client.get([key], codecs);
		t.deepEqual(results, [item]);
	});

	test.serial(`${name} extend extends TTL without creating missing items`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems(150);
		const missingKey = itemKey(randomUUID());

		const delay = sleep(SHORT_TTL_DELAY_MS);
		await client.save(entries, codecs, { ttlMs: SHORT_TTL_MS });
		await client.extend([...keys, missingKey], { ttlMs: TTL_MS });
		await delay;

		const results = await client.get([...keys, missingKey], codecs);
		t.deepEqual(results, [...values, null]);
	});

	test.serial(`${name} saveWithPrevious items expire after TTL`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems();

		const delay = sleep(SHORT_TTL_DELAY_MS);
		await client.saveWithPrevious(entries, codecs, { ttlMs: SHORT_TTL_MS });
		let results = await client.get(keys, codecs);
		t.deepEqual(results, values);

		await delay;
		results = await client.get(keys, codecs);
		t.deepEqual(
			results,
			values.map(() => null),
		);
	});

	test.serial(`${name} saveWithPrevious extends TTL on re-save`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems();

		const delay = sleep(SHORT_TTL_DELAY_MS);
		await client.saveWithPrevious(entries, codecs, { ttlMs: SHORT_TTL_MS });

		await sleep(SHORT_TTL_MS / 2);
		await client.saveWithPrevious(entries, codecs, { ttlMs: SHORT_TTL_MS });

		await delay;
		const results = await client.get(keys, codecs);
		t.deepEqual(results, values);
	});

	test(`${name} saveWithPrevious returns nulls for new items`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems();
		const result = await client.saveWithPrevious(entries, codecs, { ttlMs: TTL_MS });
		t.deepEqual(
			result,
			values.map(() => null),
		);
		const saved = await client.get(keys, codecs);
		t.deepEqual(saved, values);
	});

	test(`${name} saveWithPrevious returns previous values when overwriting`, async (t) => {
		const client = await createClient();
		const { values, entries } = mockItems();
		await client.save(entries, codecs, { ttlMs: TTL_MS });
		const result = await client.saveWithPrevious(entries, codecs, { ttlMs: TTL_MS });
		t.deepEqual(result, values);
	});

	test(`${name} saveWithPrevious mix of new and existing`, async (t) => {
		const client = await createClient();
		const { values, entries } = mockItems();
		await client.save(entries.slice(0, 2), codecs, { ttlMs: TTL_MS });
		const result = await client.saveWithPrevious(entries, codecs, { ttlMs: TTL_MS });
		t.deepEqual(result, [...values.slice(0, 2), ...values.slice(2).map(() => null)]);
	});

	test(`${name} concurrent saveWithPrevious on the same key`, async (t) => {
		const client = await createClient();

		const item = {
			...mockItem(),
			name: 'v0',
		};
		const key = itemKey(item.id);

		await client.save([{ ...key, value: item }], codecs, { ttlMs: TTL_MS });
		const [result1, result2] = await Promise.all([
			client.saveWithPrevious([{ ...key, value: { ...item, name: 'v1' } }], codecs, {
				ttlMs: TTL_MS,
			}),
			client.saveWithPrevious([{ ...key, value: { ...item, name: 'v2' } }], codecs, {
				ttlMs: TTL_MS,
			}),
		]);

		const previous1 = result1.at(0);
		const previous2 = result2.at(0);

		if (previous1 == null || previous2 == null) {
			t.fail('Both saves should return a value');
			return;
		}

		const [final] = await client.get([key], codecs);
		if (final == null) {
			t.fail('Final value should not be null');
			return;
		}
		const names = [previous1.name, previous2.name, final.name].toSorted();
		t.deepEqual(names, ['v0', 'v1', 'v2']);
	});

	test(`${name} save with disableOverwrite does not overwrite existing items`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems(5);
		await client.save(entries, codecs, { ttlMs: TTL_MS });

		const updatedEntries = values.map((item) => ({
			...itemKey(item.id),
			value: { ...item, name: 'Updated' },
		}));
		await client.save(updatedEntries, codecs, { ttlMs: TTL_MS, disableOverwrite: true });

		const results = await client.get(keys, codecs);
		t.deepEqual(results, values);
	});

	test(`${name} save with disableOverwrite saves new items`, async (t) => {
		const client = await createClient();
		const { values, keys, entries } = mockItems(5);
		await client.save(entries, codecs, { ttlMs: TTL_MS, disableOverwrite: true });

		const results = await client.get(keys, codecs);
		t.deepEqual(results, values);
	});

	test(`${name} save with disableOverwrite handles mix of new and existing`, async (t) => {
		const client = await createClient();
		const { values, entries } = mockItems(6);

		// Save first 3 items normally
		await client.save(entries.slice(0, 3), codecs, { ttlMs: TTL_MS });

		// Try to save all 6 with disableOverwrite — first 3 should be preserved, last 3 saved
		const updatedEntries = values.map((item) => ({
			...itemKey(item.id),
			value: { ...item, name: 'Updated' },
		}));
		await client.save(updatedEntries, codecs, { ttlMs: TTL_MS, disableOverwrite: true });

		const allKeys = values.map((item) => itemKey(item.id));
		const results = await client.get(allKeys, codecs);

		// First 3 should be original values, last 3 should be the "Updated" values
		t.deepEqual(results, [
			...values.slice(0, 3),
			...values.slice(3).map((v) => ({ ...v, name: 'Updated' })),
		]);
	});

	test.serial(`${name} item operations don't fail for large volumes`, async (t) => {
		t.timeout(60_000);

		const client = await createClient();
		const ttlMs = 60_000;

		const { values, entries, keys } = mockItems(200_000);
		await client.save(entries, codecs, { ttlMs });

		const result = await client.get(keys, codecs);

		t.is(result.length, values.length);
		for (let i = 0; i < values.length; i++) {
			t.is(result[i]?.id, values[i].id);
		}

		await client.del(keys);
		const afterDelete = await client.get(keys, codecs);
		t.is(afterDelete.length, keys.length);
		t.is(
			afterDelete.every((item) => item === null),
			true,
		);
	});

	test.serial(`${name} saveWithPrevious doesn't fail for large volumes`, async (t) => {
		t.timeout(60_000);
		const client = await createClient();
		const ttlMs = 60_000;
		const { values, entries } = mockItems(20_000);
		await client.save(entries, codecs, { ttlMs });
		const previous = await client.saveWithPrevious(entries, codecs, { ttlMs });
		t.deepEqual(
			previous.map((item) => item?.id),
			values.map((item) => item.id),
		);
	});

	async function createPostCache(resolve: (args: { authorId: string | null }) => Promise<Post[]>) {
		return createCache<Post>(await createClient(), {
			name: `Post_${randomUUID()}`,
			parse: (value) => JSON.parse(value) as Post,
			serialize: (value) => JSON.stringify(value),
		})
			.withQueries({
				findPosts: defineQuery({
					resolve,
					indexArgsBy: { authorId: true },
					onInsert(items, helpers) {
						return helpers.invalidateByArgs(items.map(({ authorId }) => ({ authorId })));
					},
					onDelete(_pairs, helpers) {
						return helpers.invalidateAll();
					},
				}),
			})
			.build();
	}

	function createPosts() {
		let posts: Post[] = [
			{ id: '1', authorId: 'a' },
			{ id: '2', authorId: 'b' },
		];
		let calls = 0;
		return {
			calls: () => calls,
			add: (post: Post) => posts.push(post),
			remove: (id: string) => {
				posts = posts.filter((post) => post.id !== id);
			},
			find: async ({ authorId }: { authorId: string | null }) => {
				calls++;
				return posts.filter((post) => authorId === null || post.authorId === authorId);
			},
		};
	}

	test(`${name} invalidates only the queries affected by an insert`, async (t) => {
		const posts = createPosts();
		const cache = await createPostCache(posts.find);
		const { findPosts } = cache.queries;

		for (let i = 0; i < 2; i++) {
			t.is((await findPosts({ authorId: 'a' })).length, 1);
			t.is((await findPosts({ authorId: 'b' })).length, 1);
			t.is((await findPosts({ authorId: null })).length, 2);
		}
		t.is(posts.calls(), 3);

		const post = { id: '3', authorId: 'a' };
		posts.add(post);
		await cache.insert(post, { waitForHooks: true });

		t.is((await findPosts({ authorId: 'a' })).length, 2);
		t.is((await findPosts({ authorId: 'b' })).length, 1);
		t.is((await findPosts({ authorId: null })).length, 3);
		t.is(posts.calls(), 5);

		await cache.deleteQueries();
		await findPosts({ authorId: 'b' });
		t.is(posts.calls(), 6);
	});

	test(`${name} a query resolved before a delete doesn't restore stale data`, async (t) => {
		const posts = createPosts();
		const resolved = Promise.withResolvers<void>();
		const deleted = Promise.withResolvers<void>();
		let isFirst = true;
		const cache = await createPostCache(async (args) => {
			const result = await posts.find(args);
			if (isFirst) {
				isFirst = false;
				resolved.resolve();
				await deleted.promise;
			}
			return result;
		});

		const slow = cache.queries.findPosts({ authorId: null });
		await resolved.promise;
		posts.remove('1');
		await cache.delete('1', { waitForHooks: true });
		deleted.resolve();
		t.is((await slow).length, 2);

		t.is(await cache.get('1'), null);
		t.deepEqual(await cache.queries.findPosts({ authorId: null }), [{ id: '2', authorId: 'b' }]);
	});
}
