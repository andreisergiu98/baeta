import path from 'node:path';
import {
	setField,
	type Workspace,
	type WorkspaceManifest,
	type WorkspaceRules,
} from '@baeta/workspace';

export const workspaceRules: WorkspaceRules = {
	manifest(manifest, workspace) {
		const name = manifest.name;
		if (name.startsWith('@baeta/template-')) {
			return manifest;
		}

		setMetadata(manifest, workspace);

		if (manifest.private) {
			setField(manifest, 'version', '0.0.0');
		} else {
			setPublicFields(manifest);
		}

		if (name.startsWith('@baeta/examples-')) {
			setExampleScripts(manifest, name);
		}

		if (name.startsWith('@baeta/e2e-')) {
			setE2eFields(manifest, name);
		}

		return manifest;
	},

	tsconfig(manifest) {
		const name = manifest.name;
		if (SKIP_TSCONFIG_CHECK.has(name)) {
			return null;
		}

		const withReact = hasDependency(manifest, 'react');
		const types = [
			withReact ? 'react' : null,
			hasDependency(manifest, '@types/node') ? 'node' : null,
			hasDependency(manifest, '@cloudflare/workers-types') ? '@cloudflare/workers-types' : null,
		].filter((type) => type != null);

		const tsconfig = {
			extends: '@baeta/tsconfig/tsconfig.json',
			compilerOptions: {
				rootDir: '.',
				jsx: withReact ? 'react-jsx' : undefined,
				types: types.length > 0 ? types : undefined,
				noUnusedLocals: name.startsWith('@baeta/e2e') ? false : undefined,
			},
			include: withReact ? ['**/*.ts', '**/*.tsx'] : ['**/*.ts'],
			exclude: manifest.private ? undefined : ['dist'],
		};

		return JSON.parse(JSON.stringify(tsconfig));
	},

	dependencies(manifests) {
		const ranges = new Map<string, Map<string, string[]>>();
		for (const manifest of manifests) {
			if (LEGACY_GRAPHQL_WORKSPACES.includes(manifest.name)) {
				continue;
			}
			for (const deps of [manifest.dependencies, manifest.devDependencies]) {
				for (const [dep, range] of Object.entries(deps ?? {})) {
					if (dep === 'typescript' && SEPARATE_TYPESCRIPT_WORKSPACES.has(manifest.name)) {
						continue;
					}
					const users = ranges.get(dep) ?? new Map<string, string[]>();
					ranges.set(dep, users);
					users.set(range, [...(users.get(range) ?? []), manifest.name]);
				}
			}
		}

		return [...ranges]
			.filter(([, users]) => users.size > 1)
			.map(([dep, users]) => {
				const used = [...users].map(([range, names]) => `${range} in ${names.join(', ')}`);
				return `${dep} uses different ranges: ${used.join('; ')}`;
			});
	},
};

/**
 * Supported Node.js versions for Baeta packages.
 */
const SUPPORTED_NODE_VERSIONS = '^22.20.0 || ^24.0.0 || >=26.0.0';

const LEGACY_GRAPHQL_PEER_VERSION = 'catalog:peerLegacy';

const LEGACY_GRAPHQL_WORKSPACES = [
	'@baeta/subscriptions-cloudflare',
	'@baeta/plugin-cloudflare',
	'@baeta/examples-cloudflare-ws',
];

const UNDOCUMENTED_WORKSPACES = new Set(['create-baeta']);

const SEPARATE_TYPESCRIPT_WORKSPACES = new Set([
	'@baeta/api-docs',
	'@baeta/template-apollo',
	'@baeta/template-yoga',
]);

/**
 * Packages that diverge too much from default tsconfig and should be skipped.
 */
const SKIP_TSCONFIG_CHECK = new Set([
	'baeta',
	'@baeta/api-docs',
	'@baeta/website',
	'@baeta/tsconfig',
	'@baeta/examples-federation-supergraph',
	'@baeta/template-apollo',
	'@baeta/template-yoga',
	'@baeta/examples-cloudflare',
	'@baeta/examples-cloudflare-ws',
]);

function setMetadata(manifest: WorkspaceManifest, workspace: Workspace) {
	setField(manifest, 'homepage', 'https://github.com/andreisergiu98/baeta#readme');
	setField(manifest, 'bugs.url', 'https://github.com/andreisergiu98/baeta/issues');

	setField(manifest, 'author.name', 'Andrei Pampu');
	setField(manifest, 'author.url', 'https://github.com/andreisergiu98');

	setField(manifest, 'repository.type', 'git');
	setField(manifest, 'repository.url', 'git+https://github.com/andreisergiu98/baeta.git');
	if (manifest.name !== 'baeta') {
		setField(manifest, 'repository.directory', workspace.relativeCwd);
	}

	setField(manifest, 'license', 'MIT');

	setField(manifest, 'keywords', [
		'baeta',
		'builder',
		'framework',
		'graphql',
		'schema',
		'types',
		'typescript',
	]);

	if (manifest.name !== '@baeta/website' && manifest.name !== '@baeta/changelog') {
		setField(manifest, 'type', 'module');
	}
}

function setPublicFields(manifest: WorkspaceManifest) {
	const sourceEntries = setEntries(manifest);
	setTypedocOptions(manifest, sourceEntries);

	setField(manifest, 'files', ['dist', 'CHANGELOG.md']);
	setField(manifest, 'sideEffects', false);
	setField(manifest, 'publishConfig.access', 'public');
	setField(manifest, 'engines.node', SUPPORTED_NODE_VERSIONS);

	setField(manifest, 'scripts.build', 'builder package build');
	setField(
		manifest,
		'scripts.types',
		manifest.scripts?.prebuild == null ? 'tsc --noEmit' : 'pnpm prebuild && tsc --noEmit',
	);
	setField(manifest, 'scripts.prepack', 'builder package prepack');
	setField(manifest, 'scripts.postpack', 'builder package postpack');
	setField(manifest, 'scripts.test', 'builder package test');
	setField(manifest, 'scripts.check:deps', 'builder package check-deps');

	setField(manifest, 'devDependencies.@baeta/builder', 'workspace:^');
	setField(manifest, 'devDependencies.@baeta/testing', 'workspace:^');
	setField(manifest, 'devDependencies.@baeta/tsconfig', 'workspace:^');

	setField(manifest, 'ava.extensions', ['ts']);

	if (manifest.peerDependencies?.graphql) {
		setField(
			manifest,
			'peerDependencies.graphql',
			LEGACY_GRAPHQL_WORKSPACES.includes(manifest.name)
				? LEGACY_GRAPHQL_PEER_VERSION
				: 'catalog:peer',
		);
	}
}

function setEntries(manifest: WorkspaceManifest): string[] {
	const entries = manifest.exports;
	if (entries == null) {
		setField(manifest, 'exports', undefined);
		return [];
	}

	const exports: Record<string, { types: string; default: string }> = {};
	const publishExports: Record<string, { types: string; default: string }> = {};
	const sourceEntries: string[] = [];

	for (const key in entries) {
		const dir = key === '.' ? '' : key.replace('./', '');
		const sourceEntry = `./${path.posix.join(dir, 'index.ts')}`;

		exports[key] = { types: sourceEntry, default: sourceEntry };
		publishExports[key] = {
			types: `./${path.posix.join('dist', dir, 'index.d.ts')}`,
			default: `./${path.posix.join('dist', dir, 'index.js')}`,
		};
		sourceEntries.push(sourceEntry);
	}

	setField(manifest, 'exports', exports);
	setField(manifest, 'publishConfig.exports', publishExports);
	return sourceEntries;
}

function setTypedocOptions(manifest: WorkspaceManifest, entryPoints: string[]) {
	if (UNDOCUMENTED_WORKSPACES.has(manifest.name) || entryPoints.length === 0) {
		setField(manifest, 'typedocOptions', undefined);
		return;
	}
	setField(manifest, 'typedocOptions.entryPoints', entryPoints);
	setField(manifest, 'typedocOptions.readme', 'none');
	setField(manifest, 'typedocOptions.tsconfig', './tsconfig.json');
	setField(manifest, 'typedocOptions.sort', [
		'kind',
		'instance-first',
		'required-first',
		'alphabetical-ignoring-documents',
	]);
}

function setExampleScripts(manifest: WorkspaceManifest, name: string) {
	const excludeFromBuild = ['@baeta/examples-shared', '@baeta/examples-federation-supergraph'];
	const excludeFromTypes = ['@baeta/examples-federation-supergraph'];
	const excludeFromStart = [
		...excludeFromBuild,
		'@baeta/examples-cloudflare',
		'@baeta/examples-cloudflare-ws',
	];
	if (!excludeFromBuild.includes(name)) {
		setField(manifest, 'scripts.build', 'baeta generate');
	}
	if (!excludeFromTypes.includes(name)) {
		setField(manifest, 'scripts.types', 'tsc --noEmit');
	}
	if (!excludeFromStart.includes(name)) {
		setField(
			manifest,
			'scripts.start',
			'baeta generate --watch --run="node --watch --enable-source-maps --inspect src/app.ts"',
		);
	}
}

function setE2eFields(manifest: WorkspaceManifest, name: string) {
	setField(manifest, 'scripts.e2e:types', 'tsc --noEmit');
	if (name !== '@baeta/e2e-shared') {
		setField(manifest, 'scripts.e2e:generate:baeta', 'baeta generate');
		setField(manifest, 'scripts.e2e:generate:operations', 'graphql-codegen');
		setField(manifest, 'scripts.e2e', 'ava');
	}
	setField(manifest, 'ava.extensions', ['ts']);
	setField(manifest, 'ava.timeout', '120s');
}

function hasDependency(manifest: WorkspaceManifest, name: string) {
	return name in (manifest.dependencies ?? {}) || name in (manifest.devDependencies ?? {});
}
