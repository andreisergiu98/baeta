import type { Steps } from 'github-actions-workflow-builder';
import { github, runner } from 'github-actions-workflow-builder/context';
import {
	type Expression,
	hashFiles,
	interpolate,
} from 'github-actions-workflow-builder/lib/expression';
import { useCache, useCheckout, useSetupNode } from './actions.ts';
import { createNodeVersion, type NodeVersion } from './node.ts';

export const turboCaches = {
	build: 'build',
	types: 'types',
	deps: 'deps',
	tests: 'tests',
	examples: 'examples-build',
	e2eNode: 'e2e-node',
	e2ePlatform: 'e2e-platform',
	e2eGraphql: (graphql: Expression<string>) => interpolate`e2e-graphql-${graphql}`,
} as const;

export type TurboCache = (typeof turboCaches)[keyof typeof turboCaches];

export const DEFAULT_NODE = createNodeVersion('24');

interface SetupNodeOptions {
	node?: NodeVersion<string | Expression<string>>;
	turboCache?: string | Expression<string>;
	disableStoreCache?: boolean;
	skipInstall?: boolean;
	verifyLockfile?: boolean;
}

export function setupNode(options: SetupNodeOptions = {}): Steps {
	const node = options.node ?? DEFAULT_NODE;

	return ({ run, add, when }) => {
		add(useCheckout());

		add(
			useSetupNode({
				stepName: `Setup Node ${node.node}`,
				nodeVersion: node.version,
				checkLatest: true,
				packageManagerCache: false,
			}),
		);

		run('Enable Corepack', 'corepack enable', { shell: 'bash' });

		let storeCacheMiss: Expression<boolean> | undefined;
		if (!options.disableStoreCache && !options.skipInstall) {
			const { outputs: store } = run<{ path: string }>(
				'Get pnpm store path',
				`echo "path=$(pnpm store path --silent)" >> $GITHUB_OUTPUT`,
				{ shell: 'bash' },
			);
			({ cacheMiss: storeCacheMiss } = add(
				useCache({
					stepName: 'Setup pnpm store cache',
					paths: [store.path],
					key: interpolate`pnpm-store-v1-${runner.os}-${hashFiles('**/pnpm-lock.yaml')}`,
					restoreKeys: [interpolate`pnpm-store-v1-${runner.os}-`],
				}),
			));
		}

		if (options.turboCache) {
			add(
				useCache({
					stepName: `Setup Turbo Cache for ${options.turboCache}`,
					paths: ['.cache/turbo'],
					key: interpolate`turbo-${options.turboCache}-${node.node}-${runner.os}-${github.sha}`,
					restoreKeys: [interpolate`turbo-${options.turboCache}-${node.node}-${runner.os}-`],
				}),
			);
		}

		if (!options.skipInstall) {
			add(pnpmInstall({ verifyLockfile: options.verifyLockfile }));
		}

		if (storeCacheMiss) {
			when(storeCacheMiss, () => run('Prune pnpm store', 'pnpm store prune'));
		}
	};
}

export function pnpmInstall(
	options: { verifyLockfile?: boolean; allowLockfileUpdate?: boolean } = {},
): Steps {
	return ({ run }) => {
		run(
			`pnpm install ${options.allowLockfileUpdate ? '--no-frozen-lockfile' : '--frozen-lockfile'}`,
			{
				env: {
					PNPM_CONFIG_TRUST_LOCKFILE: options.verifyLockfile ? 'false' : 'true',
				},
			},
		);
	};
}
