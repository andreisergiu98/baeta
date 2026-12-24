import test from '@baeta/testing';
import {
	decodeItemEntry,
	decodeQueryEntry,
	encodeItemEntry,
	encodeQueryEntry,
} from './entry-format.ts';

type Item = { id: string };

const parse = (value: string): Item => JSON.parse(value);

test('encodeItemEntry - prefixes the value with a 22 character hash', (t) => {
	const entry = encodeItemEntry({ id: '1' }, JSON.stringify);
	t.regex(entry, /^[\w-]{22}:\{"id":"1"\}$/);
});

test('encodeItemEntry - same value has the same hash', (t) => {
	t.is(encodeItemEntry({ id: '1' }, JSON.stringify), encodeItemEntry({ id: '1' }, JSON.stringify));
});

test('encodeItemEntry - different values have different hashes', (t) => {
	const first = encodeItemEntry({ id: '1' }, JSON.stringify);
	const second = encodeItemEntry({ id: '2' }, JSON.stringify);
	t.not(first.slice(0, 22), second.slice(0, 22));
});

test('decodeItemEntry - returns the item', (t) => {
	t.deepEqual(decodeItemEntry(encodeItemEntry({ id: 'a:b' }, JSON.stringify), parse), {
		id: 'a:b',
	});
});

test('decodeItemEntry - returns null for entries without a hash', (t) => {
	t.is(decodeItemEntry('{"id":"1"}', parse), null);
	t.is(decodeItemEntry('', parse), null);
});

test('decodeItemEntry - returns null for entries that fail to parse', (t) => {
	const entry = encodeItemEntry('not json', (value) => value);
	t.is(decodeItemEntry(entry, parse), null);
});

test('decodeQueryEntry - returns the metadata', (t) => {
	const metadata = { refs: ['1', null], isList: true, tokens: ['a'] };
	t.deepEqual(decodeQueryEntry(encodeQueryEntry(metadata)), metadata);
});

test('decodeQueryEntry - returns null for malformed and invalid entries', (t) => {
	t.is(decodeQueryEntry('not json'), null);
	t.is(decodeQueryEntry('{"refs":["1"],"isList":true}'), null);
	t.is(decodeQueryEntry('{"refs":[1],"isList":true,"tokens":[]}'), null);
});
