import type { Steps } from 'github-actions-workflow-builder';
import { type ContextValue } from 'github-actions-workflow-builder/lib/expression';
import { DEFAULT_NODE } from './targets.ts';

type MatrixOptions = { failFast?: boolean; maxParallel?: number };

function conditionalJson<T>(prValue: T, defaultValue: T): T {
	const pr = JSON.stringify(prValue);
	const def = JSON.stringify(defaultValue);
	return `\${{ fromJSON(github.event_name == 'pull_request' && '${pr}' || '${def}') }}` as unknown as T;
}

export type NodeVersion<T = string> = {
	node: T;
	version: T;
};

export function createNodeVersion(version: string): NodeVersion {
	const major = version.split('.')[0];
	return { node: major, version };
}

const OS_LABELS = {
	'ubuntu-latest': 'Linux',
	'windows-latest': 'Windows',
	'macos-latest': 'macOS',
};

type Target = {
	os?: keyof typeof OS_LABELS;
	node?: string;
	graphql?: string;
};

export type TargetMatrix = {
	pr: Target[];
	main: Target[];
};

type TargetEntry = {
	name: string;
	os: string;
	node: string;
	version: string;
	graphql: string;
};

function toEntry(suite: string, target: Target): TargetEntry {
	const node = createNodeVersion(target.node ?? DEFAULT_NODE);
	const labels = [
		target.os && OS_LABELS[target.os],
		target.node && `Node ${node.node}`,
		target.graphql && `GraphQL ${target.graphql}`,
	].filter(Boolean);
	return {
		name: `${suite} (${labels.join(', ')})`,
		os: target.os ?? 'ubuntu-latest',
		node: node.node,
		version: node.version,
		graphql: target.graphql ?? '',
	};
}

export function setTargetMatrix(
	suite: string,
	targets: TargetMatrix,
	options?: MatrixOptions,
): Steps<ContextValue<TargetEntry>> {
	return ({ setBuildMatrix }) => {
		return setBuildMatrix<Record<never, string[]>, keyof TargetEntry>(
			{},
			{
				...options,
				include: conditionalJson(
					targets.pr.map((target) => toEntry(suite, target)),
					targets.main.map((target) => toEntry(suite, target)),
				),
			},
		);
	};
}
