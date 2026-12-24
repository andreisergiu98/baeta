import test, { sinon } from '@baeta/testing';
import { MockCacheClient } from '../__test__/mock-client.ts';
import { logger } from './logger.ts';
import type { QueryTagWithArgs, QueryTagWithData } from './query.ts';
import { CacheStore } from './store.ts';

logger.warn = () => {};

type TestItem = { id: string; name: string };

function createTestStore(overrides?: Partial<{ getRef: (item: TestItem) => string }>) {
	const client = new MockCacheClient();
	const store = new CacheStore<TestItem>({
		name: 'test',
		client,
		namespace: 'ns',
		revision: 1,
		parse: (v) => JSON.parse(v) as TestItem,
		serialize: (v) => JSON.stringify(v),
		...overrides,
	});
	return { client, store };
}

async function fillQuery(store: CacheStore<TestItem>, query: QueryTagWithData<TestItem>) {
	const { tokens } = await store.getQuery(query);
	if (tokens == null) {
		throw new Error('Expected a cache miss');
	}
	await store.saveQuery(query, tokens);
}

async function readQuery(store: CacheStore<TestItem>, query: QueryTagWithArgs) {
	const { cached } = await store.getQuery(query);
	return cached;
}

test('getRefWithFallback - uses custom getRef when provided', (t) => {
	const { store } = createTestStore({ getRef: (item) => item.name });
	const ref = store.getRefWithFallback({ id: '1', name: 'Alice' });
	t.is(ref, 'Alice');
});

test('getRefWithFallback - falls back to id property', (t) => {
	const { store } = createTestStore();
	const ref = store.getRefWithFallback({ id: '42', name: 'Bob' });
	t.is(ref, '42');
});

test('getRefWithFallback - throws for null', (t) => {
	const { store } = createTestStore();
	t.throws(() => store.getRefWithFallback(null as any));
});

test('getRefWithFallback - throws for object without id', (t) => {
	const { store } = createTestStore();
	t.throws(() => store.getRefWithFallback({ name: 'no-id' } as any));
});

test('save - submits one item', async (t) => {
	const { store } = createTestStore();
	const item = { id: '1', name: 'Alice' };
	await store.save(item);
	const result = await store.get('1');
	t.deepEqual(result, item);
});

test('save - submits many items', async (t) => {
	const { store } = createTestStore();
	await store.save([
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
	const result = await store.getMany(['1', '2']);
	t.deepEqual(result, [
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
});

test('getMany - returns null if not all items are found', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	const result = await store.getMany(['1', '999']);
	t.is(result, null);
});

test('getPartial - returns nulls for missing items', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	const result = await store.getPartial(['1', '999', '1']);
	t.is(result.length, 3);
	t.deepEqual(result, [{ id: '1', name: 'Alice' }, null, { id: '1', name: 'Alice' }]);
});

test('delete - item no longer retrievable', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	await store.delete('1');
	const result = await store.get('1');
	t.is(result, null);
});

test('saveIfNotExists - saves new items', async (t) => {
	const { store } = createTestStore();
	await store.saveIfNotExists([
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
	const result = await store.getMany(['1', '2']);
	t.deepEqual(result, [
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
});

test('saveIfNotExists - does not overwrite existing items', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	await store.saveIfNotExists({ id: '1', name: 'Updated Alice' });
	const result = await store.get('1');
	t.deepEqual(result, { id: '1', name: 'Alice' });
});

test('saveIfNotExists - handles mix of new and existing items', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	await store.saveIfNotExists([
		{ id: '1', name: 'Updated Alice' },
		{ id: '2', name: 'Bob' },
	]);
	const result = await store.getMany(['1', '2']);
	t.deepEqual(result, [
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
});

test('saveQuery - submits query with single item', async (t) => {
	const { store } = createTestStore();
	const item = { id: '1', name: 'Alice' };
	await fillQuery(store, {
		name: 'findUser',
		revision: undefined,
		args: { name: 'Alice' },
		indexes: [],
		data: item,
	});
	const result = await readQuery(store, {
		name: 'findUser',
		revision: undefined,
		args: { name: 'Alice' },
		indexes: [],
	});
	t.truthy(result);
	if (result) {
		t.deepEqual(result.data, item);
	}
});

test('saveQuery - submits query with single null item', async (t) => {
	const { store } = createTestStore();
	await fillQuery(store, {
		name: 'findUser',
		revision: undefined,
		args: { name: 'Alice' },
		indexes: [],
		data: null,
	});
	const result = await readQuery(store, {
		name: 'findUser',
		revision: undefined,
		args: { name: 'Alice' },
		indexes: [],
	});
	t.truthy(result);
	if (result) {
		t.deepEqual(result.data, null);
	}
});

test('saveQuery - submits query with nullable items', async (t) => {
	const { store } = createTestStore();
	const data = [{ id: '1', name: 'Alice' }, null, { id: '2', name: 'Bob' }];
	await fillQuery(store, {
		name: 'listUsers',
		revision: undefined,
		args: {},
		indexes: [],
		data,
	});
	const result = await readQuery(store, {
		name: 'listUsers',
		revision: undefined,
		args: {},
		indexes: [],
	});
	t.truthy(result);
	if (result) {
		t.deepEqual(result.data, data);
	}
});

test('saveQuery - does not overwrite existing items', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Updated Alice' });
	await fillQuery(store, {
		name: 'findUser',
		revision: undefined,
		args: { name: 'Alice' },
		indexes: [],
		data: { id: '1', name: 'Alice' },
	});
	const result = await store.get('1');
	t.deepEqual(result, { id: '1', name: 'Updated Alice' });
});

test('getQuery - returns the tokens to save for a cache miss', async (t) => {
	const { store } = createTestStore();
	const query = {
		name: 'missing',
		revision: undefined,
		args: { x: 1 },
		indexes: [['x', 1]] as Array<[string, number]>,
	};
	const first = await store.getQuery(query);
	t.is(first.cached, null);
	t.is(first.tokens?.length, 2);
	const second = await store.getQuery(query);
	t.deepEqual(second, first);
});

test('getQuery - is a miss for metadata saved without tokens', async (t) => {
	const { client, store } = createTestStore();
	const query = { name: 'q', revision: undefined, args: {}, indexes: [] };
	client.values.set(store.keys.query(query).key, JSON.stringify({ refs: [], isList: true }));
	const result = await store.getQuery(query);
	t.is(result.cached, null);
});

test('deleteQueries - clears matching queries', async (t) => {
	const { store } = createTestStore();
	const query = {
		name: 'findUser',
		revision: undefined,
		args: { name: 'Alice' },
		indexes: [['name', 'Alice']] as Array<[string, string]>,
	};
	await fillQuery(store, { ...query, data: { id: '1', name: 'Alice' } });
	t.deepEqual(await readQuery(store, query), { data: { id: '1', name: 'Alice' } });
	await store.deleteQueries(query);
	t.is(await readQuery(store, query), null);
});

test('deleteQueries - clears queries saved with another revision', async (t) => {
	const { store } = createTestStore();
	const query = { name: 'findUser', revision: 1, args: {}, indexes: [] };
	await fillQuery(store, { ...query, data: { id: '1', name: 'Alice' } });
	t.is(await readQuery(store, { ...query, revision: 2 }), null);
	t.truthy(await readQuery(store, query));
	await store.deleteQueries({ ...query, revision: 2 });
	t.is(await readQuery(store, query), null);
});

test('saveQuery - a query resolved before an invalidation is not served', async (t) => {
	const { store } = createTestStore();
	const query = { name: 'findUsers', revision: undefined, args: {}, indexes: [] };
	const { tokens } = await store.getQuery(query);
	await store.deleteQueries(query);
	await store.getQuery(query);
	await store.saveQuery({ ...query, data: [{ id: '1', name: 'Stale' }] }, tokens ?? []);
	t.is(await readQuery(store, query), null);
});

test('getQuery - returns no tokens if they are invalidated while being created', async (t) => {
	const { client, store } = createTestStore();
	const query = { name: 'findUsers', revision: undefined, args: {}, indexes: [] };
	const stub = sinon.stub(client, 'save').resolves();
	t.deepEqual(await store.getQuery(query), { cached: null, tokens: null });
	stub.restore();
});

test('delete - a slow query cannot save the deleted item back', async (t) => {
	const { store } = createTestStore();
	const item = { id: '1', name: 'Alice' };
	await store.delete('1');
	await store.saveIfNotExists(item);
	t.is(await store.get('1'), null);
	t.deepEqual(await store.saveWithPrevious(item), [null]);
	t.deepEqual(await store.get('1'), item);
});

test('get - deletes items that fail to parse so they can be saved again', async (t) => {
	const { client, store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	client.corruptItems();
	t.is(await store.get('1'), null);
	await store.saveIfNotExists({ id: '1', name: 'Alice' });
	t.deepEqual(await store.get('1'), { id: '1', name: 'Alice' });
});

test('get - returns null if deleting a corrupt item fails', async (t) => {
	const { client, store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	client.corruptItems();
	const stub = sinon.stub(client, 'del').rejects(new Error('del failed'));
	t.is(await store.get('1'), null);
	stub.restore();
});

for (const ttlMs of [0, -1, 1000 / 3, Number.NaN, Number.POSITIVE_INFINITY]) {
	test(`CacheStore throws for ttlMs ${ttlMs}`, (t) => {
		t.throws(
			() =>
				new CacheStore<TestItem>({
					name: 'test',
					client: new MockCacheClient(),
					ttlMs,
					parse: JSON.parse,
					serialize: JSON.stringify,
				}),
			{ message: /Invalid ttlMs for cache "test"/ },
		);
	});
}

test('saveWithPrevious - returns null for previously uncached items', async (t) => {
	const { store } = createTestStore();
	const result = await store.saveWithPrevious({ id: '1', name: 'Alice' });
	t.deepEqual(result, [null]);
	const saved = await store.get('1');
	t.deepEqual(saved, { id: '1', name: 'Alice' });
});

test('saveWithPrevious - returns previous values when overwriting', async (t) => {
	const { store } = createTestStore();
	await store.save([
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
	const result = await store.saveWithPrevious([
		{ id: '1', name: 'Alice2' },
		{ id: '2', name: 'Bob2' },
	]);
	t.deepEqual(result, [
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
	const updated = await store.getMany(['1', '2']);
	t.deepEqual(updated, [
		{ id: '1', name: 'Alice2' },
		{ id: '2', name: 'Bob2' },
	]);
});

test('saveWithPrevious - handles mix of new and existing items', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	const result = await store.saveWithPrevious([
		{ id: '1', name: 'Alice2' },
		{ id: '2', name: 'Bob' },
	]);
	t.deepEqual(result, [{ id: '1', name: 'Alice' }, null]);
});

test('deleteWithPrevious - returns previous values for existing items', async (t) => {
	const { store } = createTestStore();
	await store.save([
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
	const result = await store.deleteWithPrevious(['1', '2']);
	t.deepEqual(result, [
		{ id: '1', name: 'Alice' },
		{ id: '2', name: 'Bob' },
	]);
	const gone = await store.get('1');
	t.is(gone, null);
});

test('deleteWithPrevious - returns null for non-existent items', async (t) => {
	const { store } = createTestStore();
	const result = await store.deleteWithPrevious('999');
	t.deepEqual(result, [null]);
});

test('deleteWithPrevious - handles mix of existing and missing refs', async (t) => {
	const { store } = createTestStore();
	await store.save({ id: '1', name: 'Alice' });
	const result = await store.deleteWithPrevious(['1', '999']);
	t.deepEqual(result, [{ id: '1', name: 'Alice' }, null]);
});

test('get rejects when client.get throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon.stub(client, 'get').rejects(new Error('get failed'));
	await t.throwsAsync(() => store.get('1'), { message: 'get failed' });
	stub.restore();
});

test('save rejects when client.save throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon.stub(client, 'save').rejects(new Error('save failed'));
	await t.throwsAsync(() => store.save({ id: '1', name: 'Alice' }), {
		message: 'save failed',
	});
	stub.restore();
});

test('saveWithPrevious rejects when client.saveWithPrevious throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon.stub(client, 'saveWithPrevious').rejects(new Error('saveWithPrevious failed'));
	await t.throwsAsync(() => store.saveWithPrevious({ id: '1', name: 'Alice' }), {
		message: 'saveWithPrevious failed',
	});
	stub.restore();
});

test('delete rejects when client.softDel throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon.stub(client, 'softDel').rejects(new Error('softDel failed'));
	await t.throwsAsync(() => store.delete('1'), { message: 'softDel failed' });
	stub.restore();
});

test('deleteWithPrevious rejects when client.softDelWithPrevious throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon
		.stub(client, 'softDelWithPrevious')
		.rejects(new Error('softDelWithPrevious failed'));
	await t.throwsAsync(() => store.deleteWithPrevious('1'), {
		message: 'softDelWithPrevious failed',
	});
	stub.restore();
});

test('getQuery rejects when client.get throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon.stub(client, 'get').rejects(new Error('get failed'));
	await t.throwsAsync(
		() => store.getQuery({ name: 'findUser', revision: undefined, args: {}, indexes: [] }),
		{ message: 'get failed' },
	);
	stub.restore();
});

test('saveQuery rejects when client.save throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon.stub(client, 'save').rejects(new Error('save failed'));
	await t.throwsAsync(
		() =>
			store.saveQuery(
				{ name: 'findUser', revision: undefined, args: {}, indexes: [], data: null },
				['token'],
			),
		{ message: 'save failed' },
	);
	stub.restore();
});

test('deleteQueries rejects when client.del throws', async (t) => {
	const { client, store } = createTestStore();
	const stub = sinon.stub(client, 'del').rejects(new Error('del failed'));
	await t.throwsAsync(
		() => store.deleteQueries({ name: 'findUser', revision: undefined, indexes: [] }),
		{ message: 'del failed' },
	);
	stub.restore();
});
