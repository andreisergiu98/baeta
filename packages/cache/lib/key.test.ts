import test from '@baeta/testing';
import { CacheKeys } from './key.ts';
import type { QueryArgs } from './query.ts';

const keys = new CacheKeys({ namespace: 'ns', name: 'test', revision: '1' });
const tag = { name: 'q', revision: undefined };

function queryKey(args: QueryArgs) {
	return keys.query({ ...tag, args }).key;
}

test('item - has proper format', (t) => {
	t.deepEqual(keys.item('abc'), { kind: 'item', key: 'ns:{test:item}:f1:rev_1:id:abc' });
	t.deepEqual(keys.item(1), { kind: 'item', key: 'ns:{test:item}:f1:rev_1:id:1' });
	t.deepEqual(keys.item(1n), { kind: 'item', key: 'ns:{test:item}:f1:rev_1:id:1' });
});

test('uses the default namespace and revision', (t) => {
	const defaults = new CacheKeys({ name: 'test' });
	t.deepEqual(defaults.item('abc'), {
		kind: 'item',
		key: 'baeta:{test:item}:f1:rev_default:id:abc',
	});
	t.true(
		defaults
			.query({ ...tag, args: {} })
			.key.startsWith('baeta:{test:query:q}:f1:rev_default_default:q:'),
	);
});

test('query - has proper format', (t) => {
	t.is(keys.query({ ...tag, args: {} }).kind, 'query');
	t.regex(queryKey({ x: 1 }), /^ns:\{test:query:q\}:f1:rev_1_default:q:[\w-]{43}$/);
});

test('query - combines store and query revision', (t) => {
	const key = keys.query({ name: 'q', revision: 2, args: {} });
	t.true(key.key.startsWith('ns:{test:query:q}:f1:rev_1_2:q:'));
});

test('query - ignores key order', (t) => {
	t.is(queryKey({ a: 1, b: { c: 1, d: 2 } }), queryKey({ b: { d: 2, c: 1 }, a: 1 }));
});

const distinctArgs: Array<[string, QueryArgs, QueryArgs]> = [
	['values', { name: 'Alice' }, { name: 'Bob' }],
	['value types', { id: 1 }, { id: '1' }],
	['null and missing', { id: null }, {}],
	['array order', { ids: [1, 2] }, { ids: [2, 1] }],
	[
		'quotes in strings',
		{ status: 'draft', visibility: 'private' },
		{ status: "draft',visibility:'private" },
	],
	['quotes in arrays', { ids: ['1', '2'] }, { ids: ["1','2"] }],
	['separators in keys', { a: 1, b: 2 }, { 'a:1,b': 2 }],
	['JSON in strings', { a: '1","b":"2' }, { a: '1', b: '2' }],
];

for (const [name, a, b] of distinctArgs) {
	test(`query - distinguishes ${name}`, (t) => {
		t.not(queryKey(a), queryKey(b));
	});
}

test('query - throws for values that JSON cannot represent', (t) => {
	t.throws(() => queryKey({ x: Number.NaN }));
});

test('tokens - has a token for all queries and for each index', (t) => {
	const tokens = keys.tokens({
		...tag,
		indexes: [
			['str', 'value'],
			['null', null],
		],
	});
	t.is(tokens.length, 3);
	t.deepEqual(tokens[0], { kind: 'token', key: 'ns:{test:query:q}:tok:all' });
	t.regex(tokens[1].key, /^ns:\{test:query:q\}:tok:[\w-]{43}$/);
	t.regex(tokens[2].key, /^ns:\{test:query:q\}:tok:[\w-]{43}$/);
	t.not(tokens[1].key, tokens[2].key);
});

test('tokens - has the unfiltered token if no indexed arg is set', (t) => {
	const unfiltered = 'ns:{test:query:q}:tok:unfiltered';
	t.true(keys.tokens({ ...tag, indexes: [] }).some(({ key }) => key === unfiltered));
	t.true(keys.tokens({ ...tag, indexes: [['a', null]] }).some(({ key }) => key === unfiltered));
	t.false(keys.tokens({ ...tag, indexes: [['a', false]] }).some(({ key }) => key === unfiltered));
});

test('tokens - distinguishes value types', (t) => {
	const token = (index: [string, string | number | boolean | null]) =>
		keys.tokens({ ...tag, indexes: [index] })[1].key;
	t.not(token(['userId', 1]), token(['userId', '1']));
	t.not(token(['flag', true]), token(['flag', 'true']));
	t.not(token(['value', null]), token(['value', 'null']));
});

test('tokens - do not include the revision', (t) => {
	const other = new CacheKeys({ namespace: 'ns', name: 'test', revision: '2' });
	const query = { name: 'q', revision: 3, indexes: [] };
	t.deepEqual(other.tokens(query), keys.tokens({ ...tag, indexes: [] }));
});

test('invalidatedTokens - is the token for all queries if there are no indexes', (t) => {
	t.deepEqual(keys.invalidatedTokens({ ...tag, indexes: [] }), [
		{ kind: 'token', key: 'ns:{test:query:q}:tok:all' },
	]);
});

test('invalidatedTokens - is the unfiltered token and each index token', (t) => {
	const query = { ...tag, indexes: [['a', 1]] as Array<[string, number]> };
	const [, indexToken] = keys.tokens(query);
	t.deepEqual(keys.invalidatedTokens(query), [
		{ kind: 'token', key: 'ns:{test:query:q}:tok:unfiltered' },
		indexToken,
	]);
});
