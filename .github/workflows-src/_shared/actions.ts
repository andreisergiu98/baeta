import type { Steps } from 'github-actions-workflow-builder';
import type { ContextValue } from 'github-actions-workflow-builder/lib/ContextValue';
import {
	eq,
	joinStrings,
	neq,
	type Expression,
} from 'github-actions-workflow-builder/lib/expression';

const actions = {
	checkout: 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1', // v7.0.1
	setupNode: 'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce', // v7.2.0
	cache: 'actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9', // v6.1.0
	createGithubAppToken: 'actions/create-github-app-token@f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc', // v3.4.0
	githubScript: 'actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3', // v9.0.0
	uploadArtifact: 'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9', // v7.0.2
	downloadArtifact: 'actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333', // v8.0.2
	changesets: 'changesets/action@a45c4d594aa4e2c509dc14a9f2b3b67ba3780d0d', // v1.9.0
	dockerLogin: 'docker/login-action@8aa5831fb8d48d8f76594c7ddde61ae58019f550', // v4.8.0
	uploadPagesArtifact: 'actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf', // v5.0.1
	deployPages: 'actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346', // v5.0.1
	renovate: 'renovatebot/github-action@cd01a7e29b5091242878d716318b19d554f7ee30', // v48.0.3
	socket: 'SocketDev/action@9ba0dc64cc8718a5e775c1cbcad779f4788bf6a6', // v1.4.0
};

export interface UseCheckoutOptions {
	stepName?: string;
	ref?: Expression<string>;
	fetchDepth?: Expression<number>;
}

export function useCheckout(options: UseCheckoutOptions = {}): Steps {
	return ({ use }) => {
		use(options.stepName || 'Git Checkout', actions.checkout, {
			with: {
				ref: options.ref,
				'fetch-depth': options.fetchDepth,
			},
		});
	};
}

export interface UseCacheOptions {
	stepName?: string;
	paths: Expression<string>[];
	key: Expression<string>;
	restoreKeys?: Expression<string>[];
}

export function useCache(options: UseCacheOptions): Steps<{
	cacheHit: Expression<boolean>;
	cacheMiss: Expression<boolean>;
}> {
	return ({ use }) => {
		const { outputs } = use<{ 'cache-hit': string }>(
			options.stepName || 'Enable Cache',
			actions.cache,
			{
				with: {
					path: joinStrings(options.paths, '\n'),
					key: options.key,
					'restore-keys': options.restoreKeys && joinStrings(options.restoreKeys, '\n'),
				},
			},
		);
		return {
			cacheHit: eq(outputs['cache-hit'], 'true'),
			cacheMiss: neq(outputs['cache-hit'], 'true'),
		};
	};
}

export interface UseCacheRestoreOptions {
	stepName?: string;
	paths: Expression<string>[];
	key: Expression<string>;
	restoreKeys?: Expression<string>[];
	failOnCacheMiss?: Expression<boolean>;
	lookupOnly?: Expression<boolean>;
}

export function useCacheRestore(options: UseCacheRestoreOptions): Steps<{
	cacheHit: Expression<boolean>;
	cacheMiss: Expression<boolean>;
	cachePrimaryKey: Expression<string>;
	cacheMatchedKey: Expression<string>;
}> {
	return ({ use }) => {
		const { outputs } = use<{
			'cache-hit': string;
			'cache-primary-key': string;
			'cache-matched-key': string;
		}>(
			options.stepName || 'Restore Cache',
			actions.cache.replace('actions/cache@', 'actions/cache/restore@'),
			{
				with: {
					path: joinStrings(options.paths, '\n'),
					key: options.key,
					'restore-keys': options.restoreKeys && joinStrings(options.restoreKeys, '\n'),
					'fail-on-cache-miss': options.failOnCacheMiss,
					'lookup-only': options.lookupOnly,
				},
			},
		);
		return {
			cacheHit: eq(outputs['cache-hit'], 'true'),
			cacheMiss: neq(outputs['cache-hit'], 'true'),
			cachePrimaryKey: outputs['cache-primary-key'],
			cacheMatchedKey: outputs['cache-matched-key'],
		};
	};
}

export interface UseCacheSaveOptions {
	stepName?: string;
	paths: Expression<string>[];
	key: Expression<string>;
	uploadChunkSize?: Expression<number>;
}

export function useCacheSave(options: UseCacheSaveOptions): Steps {
	return ({ use }) => {
		use(
			options.stepName || 'Save Cache',
			actions.cache.replace('actions/cache@', 'actions/cache/save@'),
			{
				with: {
					path: joinStrings(options.paths, '\n'),
					key: options.key,
					'upload-chunk-size': options.uploadChunkSize,
				},
			},
		);
	};
}

export interface UseUploadArtifactOptions {
	stepName?: string;
	name?: Expression<string>;
	path: Expression<string>;
	ifNoFilesFound?: 'warn' | 'error' | 'ignore';
	retentionDays?: Expression<number>;
	compressionLevel?: Expression<number>;
	overwrite?: Expression<boolean>;
	includeHiddenFiles?: Expression<boolean>;
	archive?: Expression<boolean>;
}

export function useUploadArtifact(options: UseUploadArtifactOptions): Steps {
	return ({ use }) => {
		const { outputs } = use<{
			'artifact-id': string;
			'artifact-url': string;
			'artifact-name': string;
		}>(options.stepName || 'Upload Artifact', actions.uploadArtifact, {
			with: {
				name: options.name,
				path: options.path,
				archive: options.archive,
				overwrite: options.overwrite,
				'if-no-files-found': options.ifNoFilesFound,
				'retention-days': options.retentionDays,
				'compression-level': options.compressionLevel,
				'include-hidden-files': options.includeHiddenFiles,
			},
		});
		return {
			artifactId: outputs['artifact-id'],
			artifactUrl: outputs['artifact-url'],
			artifactName: outputs['artifact-name'],
		};
	};
}

export interface UseDownloadArtifactOptions {
	stepName?: string;
	name: Expression<string>;
	artifactIds?: Expression<string>[];
	path?: Expression<string>;
	patterns?: Expression<string>;
	mergeMultiple?: Expression<boolean>;
	githubToken?: Expression<string>;
	repository?: Expression<string>;
	runId?: Expression<string>;
	skipDecompress?: Expression<boolean>;
	digestMismatch?: 'info' | 'warn' | 'error' | 'ignore';
	continueOnError?: Expression<boolean>;
}

export function useDownloadArtifact(options: UseDownloadArtifactOptions): Steps {
	return ({ use }) => {
		const { outputs } = use<{
			'download-path': string;
		}>(options.stepName || 'Download Artifact', actions.downloadArtifact, {
			with: {
				name: options.name,
				path: options.path,
				patterns: options.patterns,
				repository: options.repository,
				'artifact-ids': options.artifactIds ? joinStrings(options.artifactIds, ',') : undefined,
				'run-id': options.runId,
				'merge-multiple': options.mergeMultiple,
				'github-token': options.githubToken,
				'skip-decompress': options.skipDecompress,
				'digest-mismatch': options.digestMismatch,
			},
			continueOnError: options.continueOnError,
		});
		return {
			downloadPath: outputs['download-path'],
		};
	};
}

export interface UseSetupNodeOptions {
	stepName?: string;
	nodeVersion?: Expression<string>;
	checkLatest?: Expression<boolean>;
	packageManagerCache?: Expression<boolean>;
}

export function useSetupNode(options: UseSetupNodeOptions = {}): Steps {
	return ({ use }) => {
		use(options.stepName || 'Setup Node', actions.setupNode, {
			with: {
				'node-version': options.nodeVersion,
				'check-latest': options.checkLatest,
				'package-manager-cache': options.packageManagerCache,
			},
		});
	};
}

export interface UseGithubAppTokenOptions {
	stepName?: string;
	clientId: Expression<string>;
	clientSecret: Expression<string>;
	owner: Expression<string>;
	repositories: Expression<string>;
}

export function useGithubAppToken(
	options: UseGithubAppTokenOptions,
): Steps<ContextValue<{ token: string }>> {
	return ({ use }) => {
		const { outputs } = use<{ token: string }>(
			options.stepName || 'Create GitHub App Token',
			actions.createGithubAppToken,
			{
				with: {
					'client-id': options.clientId,
					'private-key': options.clientSecret,
					owner: options.owner,
					repositories: options.repositories,
				},
			},
		);
		return outputs;
	};
}

export interface UseGithubScriptOptions {
	stepName?: string;
	script: Expression<string>;
}

export function useGithubScript(options: UseGithubScriptOptions): Steps {
	return ({ use }) => {
		use(options.stepName || 'Run Github Script', actions.githubScript, {
			with: {
				script: options.script,
			},
		});
	};
}

export interface UseDockerLoginOptions {
	stepName?: string;
	registry: Expression<string>;
	username: Expression<string>;
	password: Expression<string>;
}

export function useDockerLogin(options: UseDockerLoginOptions): Steps {
	return ({ use }) => {
		use(options.stepName || 'Docker Login', actions.dockerLogin, {
			with: {
				registry: options.registry,
				username: options.username,
				password: options.password,
			},
		});
	};
}

export interface UseChangesetsOptions {
	stepName?: string;
	publishCommand: Expression<string>;
	versionCommand: Expression<string>;
	commitMessage: Expression<string>;
	prTitle: Expression<string>;
	prDraft?: 'create' | 'always';
	createPRToken: Expression<string>;
	createReleaseToken: Expression<string>;
}

export function useChangesets(
	options: UseChangesetsOptions,
): Steps<{ isRelease: Expression<boolean> }> {
	return ({ use }) => {
		const { outputs } = use<{ hasChangesets: string }>(
			options.stepName || 'Run @changesets/action',
			actions.changesets,
			{
				with: {
					publish: options.publishCommand,
					version: options.versionCommand,
					commit: options.commitMessage,
					title: options.prTitle,
					prDraft: options.prDraft,
					commitMode: 'github-api',
					createGithubReleases: false,
				},
				env: {
					GITHUB_TOKEN: options.createPRToken,
					RELEASE_GITHUB_TOKEN: options.createReleaseToken,
				},
			},
		);
		return {
			isRelease: eq(outputs.hasChangesets, 'false'),
		};
	};
}

export interface UseUploadPagesArtifactOptions {
	stepName?: string;
	path: Expression<string>;
}

export function useUploadPagesArtifact(options: UseUploadPagesArtifactOptions): Steps {
	return ({ use }) => {
		use(options.stepName || 'Upload Pages Artifact', actions.uploadPagesArtifact, {
			with: {
				path: options.path,
			},
		});
	};
}

export interface UseDeployPagesOptions {
	stepName?: string;
}

export function useDeployPages(options: UseDeployPagesOptions = {}): Steps {
	return ({ use }) => {
		use(options.stepName || 'Deploy to GitHub Pages', actions.deployPages);
	};
}

export interface UseRenovateOptions {
	stepName?: string;
	token: Expression<string>;
	configurationFile: Expression<string>;
	logLevel?: Expression<string>;
	repositoryCache?: Expression<string>;
	platformCommit?: Expression<string>;
	repositories?: Expression<string>;
	nodeOptions?: Expression<string>;
	allowedCommands?: Expression<string>[];
	dockerUser?: Expression<string>;
	dockerCmdFile?: Expression<string>;
	dockerVolumes?: Expression<string>[];
	customEnvVariables?: Record<string, Expression<string>>;
}

export function useRenovate(options: UseRenovateOptions): Steps {
	return ({ use }) => {
		use(options.stepName || 'Run Renovate', actions.renovate, {
			with: {
				token: options.token,
				configurationFile: options.configurationFile,
				'docker-user': options.dockerUser,
				'docker-cmd-file': options.dockerCmdFile,
				'docker-volumes': options.dockerVolumes && joinStrings(options.dockerVolumes, ';'),
			},
			env: {
				RENOVATE_REPOSITORY_CACHE: options.repositoryCache,
				RENOVATE_PLATFORM_COMMIT: options.platformCommit,
				RENOVATE_REPOSITORIES: options.repositories,
				RENOVATE_ALLOWED_COMMANDS:
					options.allowedCommands && JSON.stringify(options.allowedCommands),
				RENOVATE_CUSTOM_ENV_VARIABLES:
					options.customEnvVariables && JSON.stringify(options.customEnvVariables),
				LOG_LEVEL: options.logLevel,
				NODE_OPTIONS: options.nodeOptions,
			},
		});
	};
}

export interface UseSocketFirewallOptions {
	stepName?: string;
}

export function useSocketFirewall(options: UseSocketFirewallOptions = {}): Steps {
	return ({ use }) => {
		use(options.stepName || 'Setup Socket Firewall', actions.socket, {
			with: {
				mode: 'firewall-free',
				shims: false,
			},
		});
	};
}
