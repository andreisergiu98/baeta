import type { TargetMatrix } from './matrix.ts';

export const DEFAULT_NODE = '24';

const NODE = ['22', '24', '26'].map((node) => ({ node }));
const GRAPHQL = ['16.6.0', '^16', '17.0.0'].map((graphql) => ({ graphql }));
const PLATFORMS = (['windows-latest', 'macos-latest'] as const).map((os) => ({ os }));

export const UNIT: TargetMatrix = {
	pr: [{ node: '22' }, { graphql: '16.6.0' }],
	main: [...NODE, ...GRAPHQL],
};

export const E2E: TargetMatrix = {
	pr: [{ node: '22' }, ...PLATFORMS, { graphql: '16.6.0' }, { graphql: '17.0.0' }],
	main: [...NODE, ...PLATFORMS, ...GRAPHQL],
};
