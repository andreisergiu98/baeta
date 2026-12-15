import { build } from '@baeta/builder/bundler';

export async function bundleTest() {
	await build({
		input: '__test__/create-env.ts',
		external: ['cloudflare:workers'],
		output: { file: './dist/create-env.js', format: 'esm' },
	});
}
