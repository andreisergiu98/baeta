import changesetConfig from '../.changeset/config.json' with { type: 'json' };

/*
 * tsdown defaults for packages that require building.
 */
export const BUILD_DEFAULTS = {
	target: 'es2024',
	dts: true,
	clean: true,
	sourcemap: true,
	fixedExtension: false,
	outDir: 'dist',
	publint: { strict: true },
	attw: { level: 'error' },
} as const;

/**
 * Dev dependencies that are allowed to be unused in the codebase, as they are only used in tests or build scripts.
 */
export const ALLOWED_UNUSED_DEV_DEPS = new Set([
	'@baeta/builder',
	'@baeta/testing',
	'@baeta/tsconfig',
	'typescript',
]);

export interface PackageDependenciesOverrides {
	ignoreDeps?: string[];
	ignoreMissingDeps?: string[];
	ignoreDevDeps?: string[];
}

export const PACKAGE_DEPENDENCY_OVERRIDES: Record<string, PackageDependenciesOverrides> = {
	'@baeta/cli': {
		ignoreDevDeps: ['graphql'],
	},
	'@baeta/plugin-graphql': {
		ignoreDevDeps: ['@types/node'],
	},
	'@baeta/plugin-directives': {
		ignoreDevDeps: ['@types/node'],
	},
	'@baeta/plugin-pagination': {
		ignoreDevDeps: ['@types/node', 'graphql'],
	},
	'@baeta/plugin-exec': {
		ignoreDevDeps: ['@types/node'],
	},
	'@baeta/plugin-cloudflare': {
		ignoreDevDeps: ['@types/node', '@cloudflare/workers-types', 'graphql'],
	},
	'@baeta/plugin-gitignore': {
		ignoreDevDeps: ['@types/node'],
	},
	'@baeta/util-graphql': {
		ignoreDevDeps: ['@types/node'],
	},
	'@baeta/subscriptions-cloudflare': {
		ignoreDevDeps: ['@cloudflare/workers-types'],
	},
	'@baeta/cache-cloudflare': {
		ignoreMissingDeps: ['cloudflare:workers'],
		ignoreDevDeps: ['@cloudflare/workers-types'],
	},
	'@baeta/extension-cache': {
		ignoreDevDeps: ['graphql'],
	},
	'@baeta/subscriptions-pubsub': {
		ignoreDevDeps: ['graphql'],
	},
};

const changesetFixedPackages = changesetConfig.fixed.at(0);
if (changesetFixedPackages == null) {
	throw new Error('No fixed packages found in changeset config');
}

export const PACKAGES_WITH_FIXED_VERSIONS = new Set(changesetFixedPackages);
