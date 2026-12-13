import { writeFile } from 'node:fs/promises';
import {
	getPublicWorkspacePackages,
	loadWorkspaceProject,
	type PublicWorkspacePackage,
} from '@baeta/workspace';
import { defineCommand } from 'citty';
import { execa } from 'execa';
import symbols from 'log-symbols';
import ora from 'ora';
import { getConfirmation } from '../../lib/prompts.ts';
import {
	createPackagesVersionTags,
	createReleaseNotes,
	createReleaseNotesMetadata,
} from '../../lib/release-notes.ts';
import { getReleaseTag } from '../../lib/release-tag.ts';

const preReleaseTag = await getReleaseTag();
const branchTagMap = new Map<string, string>([
	['main', 'latest'],
	['next', 'next'],
]);

export const publishCommand = defineCommand({
	meta: {
		name: 'publish',
		description: 'Publish all packages',
	},
	args: {
		tag: {
			type: 'string',
			description: 'The tag to use for the release. By default respects the changeset tag',
			default: preReleaseTag,
		},
		ci: {
			type: 'boolean',
			description: 'Whether to run in CI mode',
			default: false,
		},
		'check-branch': {
			type: 'string',
			description: 'Check if the current branch is matching the expected release tag',
		},
		'skip-build': {
			type: 'boolean',
			description: 'Skip building the packages',
			default: false,
		},
		'dry-run': {
			type: 'boolean',
			description: 'Perform a dry run instead of publishing',
		},
		'extra-args': {
			type: 'string',
			description: 'Extra arguments to pass to the npm publish command',
		},
		'create-release': {
			type: 'boolean',
			description: 'Whether to create a GitHub release for this release',
			default: false,
		},
		'create-tags': {
			type: 'boolean',
			description: 'Whether to create version tags for each released package',
			default: false,
		},
	},
	async run({ args }) {
		if (args.ci === false) {
			const confirmedReleaseTag = await getConfirmation(
				`This will publish all packages using the release tag "${args.tag}". Continue?`,
			);

			if (!confirmedReleaseTag) {
				process.exit(1);
			}
		}

		if (args['check-branch'] !== undefined) {
			const expectedTag = branchTagMap.get(args['check-branch']);
			if (!expectedTag) {
				throw new Error(`Invalid branch "${args['check-branch']}"`);
			}
			if (args.tag !== expectedTag) {
				throw new Error(
					`Expected release tag to be "${expectedTag}" for branch "${args['check-branch']}"`,
				);
			}
		}

		if (args['create-release']) {
			assertReleasableTag(args.tag, 'Creating GitHub release');
		}

		if (args['create-tags']) {
			assertReleasableTag(args.tag, 'Creating version tags');
		}

		if (args['skip-build'] !== true) {
			await runBuild();
		}

		const packages = await getPackagesForPublish();
		if (packages.length === 0) {
			console.warn(`${symbols.warning} No unpublished packages found, skipping release.`);
			return;
		}

		await runPublish({
			packages,
			tag: args.tag,
			dryRun: args['dry-run'],
			extraArgs: args['extra-args'],
		});

		if (args['create-release']) {
			await runCreateGithubRelease({
				packages,
				tag: args.tag,
				dryRun: args['dry-run'],
			});
		}

		if (args['create-tags']) {
			await runCreateVersionTags({
				packages,
				dryRun: args['dry-run'],
			});
		}
	},
});

async function getPackagesForPublish() {
	const project = await loadWorkspaceProject();
	const workspacePackages = await Promise.all(
		getPublicWorkspacePackages(project).map(async (pkg) => {
			return {
				...pkg,
				isPublished: await isPackagePublished(pkg.name, pkg.version),
			};
		}),
	);
	return workspacePackages.filter((pkg) => !pkg.isPublished);
}

async function runBuild() {
	console.log(`${symbols.info} Building packages before release...`);
	await execa('pnpm', ['-w', 'run', 'build'], {
		stdio: 'inherit',
	});
	console.log(`${symbols.success} Build completed successfully`);
}

interface PublishOptions {
	packages: PublicWorkspacePackage[];
	tag: string;
	dryRun?: boolean;
	extraArgs?: string;
}

async function runPublish({ packages, tag, dryRun, extraArgs }: PublishOptions) {
	console.log(`${symbols.info} Publishing packages with tag "${tag}"...`);

	const runArgs: string[] = [`--tag=${tag}`, !dryRun ? '--provenance' : '--dry-run'];
	if (extraArgs) {
		runArgs.push(extraArgs);
	}

	for (const pkg of packages) {
		console.log(`${symbols.info} Will publish ${pkg.name}@${pkg.version}`);
		await execa('pnpm', ['--filter', pkg.name, 'publish', '--no-git-checks', ...runArgs], {
			stdio: 'inherit',
		});
	}

	console.log(`${symbols.success} Packages published successfully`);
}

interface CreateGithubReleaseOptions {
	packages: PublicWorkspacePackage[];
	tag: string;
	dryRun?: boolean;
}

async function runCreateGithubRelease({ packages, tag, dryRun }: CreateGithubReleaseOptions) {
	const isPrerelease = tag !== 'latest';

	if (dryRun) {
		const metadata = await createReleaseNotesMetadata({
			packages: packages,
			isPrerelease,
		});
		console.log(
			`${symbols.info} Would create GitHub release with name: ${metadata.name} and tag: ${metadata.tag_name}`,
		);
		await writeFile('release-notes.md', metadata.body, 'utf-8');
		return;
	}

	const githubToken = process.env.RELEASE_GITHUB_TOKEN;
	if (!githubToken) {
		throw new Error(
			'RELEASE_GITHUB_TOKEN environment variable is required to create a GitHub release',
		);
	}

	const spinner = ora('Creating GitHub release...').start();

	const metadata = await createReleaseNotesMetadata({
		packages,
		isPrerelease,
	});

	await createReleaseNotes({
		metadata,
		githubToken,
	});

	spinner.succeed(
		`GitHub release created successfully with name: ${metadata.name} and tag: ${metadata.tag_name}`,
	);
}

interface CreateVersionTagsOptions {
	packages: PublicWorkspacePackage[];
	dryRun?: boolean;
}

async function runCreateVersionTags({ packages, dryRun }: CreateVersionTagsOptions) {
	if (dryRun) {
		const tags = packages.map((pkg) => `  - ${pkg.name}@${pkg.version}`).join('\n');
		console.log(`${symbols.info} Would create version tags for the following packages:\n${tags}`);
		return;
	}

	const githubToken = process.env.RELEASE_GITHUB_TOKEN;
	if (!githubToken) {
		throw new Error('RELEASE_GITHUB_TOKEN environment variable is required to create version tags');
	}

	const spinner = ora('Tagging packages...').start();

	await createPackagesVersionTags({
		packages,
		githubToken,
	});

	spinner.succeed('Packages tagged successfully');
}

function assertReleasableTag(tag: string, feature: string) {
	if (tag !== 'latest' && tag !== 'next') {
		throw new Error(`${feature} is only supported for "latest" and "next" tags`);
	}
}

async function isPackagePublished(name: string, version: string): Promise<boolean> {
	const url = `https://registry.npmjs.org/${encodeURIComponent(name)}/${encodeURIComponent(version)}`;
	const res = await fetch(url);
	if (res.status === 200) return true;
	if (res.status === 404) return false;
	throw new Error(`Unexpected status ${res.status} for ${name}@${version}`);
}
