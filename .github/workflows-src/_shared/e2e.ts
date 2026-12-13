import { type JobReference, type Steps } from 'github-actions-workflow-builder';
import { interpolate, type Expression } from 'github-actions-workflow-builder/lib/expression';
import { useDownloadArtifact } from './actions.ts';
import type { NodeVersion } from './node.ts';
import { pnpmInstall, setupNode } from './setup.ts';

export function e2e(options: {
	buildJob: JobReference<void>;
	node?: NodeVersion<string | Expression<string>>;
	turboCache: Expression<string>;
	graphql?: Expression<string>;
}): Steps {
	return ({ run, add, addDependencies }) => {
		addDependencies(options.buildJob);

		add(
			setupNode({
				node: options.node,
				turboCache: options.turboCache,
			}),
		);

		add(
			useDownloadArtifact({
				stepName: 'Download package dist',
				name: 'package-dist',
				path: 'packages',
			}),
		);

		run('pnpm builder project use-dist');
		if (options.graphql) {
			run(interpolate`pnpm builder project set-catalog graphql ${options.graphql}`);
		}
		add(pnpmInstall({ allowLockfileUpdate: true }));

		run('pnpm check:e2e:setup');
		run('pnpm check:e2e:run');
	};
}
