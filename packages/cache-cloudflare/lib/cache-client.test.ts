import { readFile } from 'node:fs/promises';
import test from '@baeta/testing';
import { runTestsForClient } from '@baeta/tests-cache-clients';
import { Miniflare } from 'miniflare';
import { bundleTest } from '../__test__/bundle-worker.ts';
import { CloudflareCacheClient } from './cache-client.ts';

await bundleTest();

const mf = new Miniflare({
	workers: [
		{
			config: {
				name: 'baeta-cache',
				compatibilityDate: '2023-02-24',
				manifest: {
					mainModule: 'create-env.js',
					modules: {
						'create-env.js': {
							type: 'esm',
							contents: await readFile('./dist/create-env.js', 'utf8'),
						},
					},
				},
				env: {
					BAETA_CACHE: { type: 'durable-object', worker: 'baeta-cache', exportName: 'BaetaCache' },
				},
				exports: {
					BaetaCache: { type: 'durable-object', storage: 'sqlite' },
				},
			},
		},
	],
});
const env: { BAETA_CACHE: DurableObjectNamespace } = await mf.getBindings();
const store = env.BAETA_CACHE;

// Warm-up worker
await new CloudflareCacheClient(store).getPartialItems(['t:s:item:rev_1:id:warmup'], {
	ttlMs: 1000,
	serialize: JSON.stringify,
	parse: JSON.parse,
});

test.after.always(async () => {
	await mf.dispose();
});

runTestsForClient(async () => new CloudflareCacheClient(store), test, 'CloudflareCacheClient');
