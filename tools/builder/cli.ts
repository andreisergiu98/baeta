import { defineCommand, runMain } from 'citty';

const main = defineCommand({
	meta: {
		name: 'builder',
		description: 'Build, check and release Baeta workspaces',
	},
	subCommands: {
		docs: defineCommand({
			meta: {
				name: 'docs',
				description: 'Commands for the docs website',
			},
			subCommands: {
				generate: () => import('./commands/docs/generate.ts').then((m) => m.generateDocsCommand),
			},
		}),
		package: defineCommand({
			meta: {
				name: 'package',
				description: 'Commands for the package in the current directory',
			},
			subCommands: {
				build: () => import('./commands/package/build.ts').then((m) => m.buildCommand),
				'check-deps': () =>
					import('./commands/package/check-deps.ts').then((m) => m.checkDepsCommand),
				prepack: () => import('./commands/package/pack.ts').then((m) => m.prepackCommand),
				postpack: () => import('./commands/package/pack.ts').then((m) => m.postpackCommand),
				test: () => import('./commands/package/test.ts').then((m) => m.testCommand),
				'write-versions': () =>
					import('./commands/package/write-versions.ts').then((m) => m.writeVersionsCommand),
			},
		}),
		project: defineCommand({
			meta: {
				name: 'project',
				description: 'Commands for all workspaces of the project',
			},
			subCommands: {
				check: () => import('./commands/project/check.ts').then((m) => m.checkCommand),
				generate: () => import('./commands/project/generate.ts').then((m) => m.generateCommand),
				'set-catalog': () =>
					import('./commands/project/set-catalog.ts').then((m) => m.setCatalogCommand),
				'use-dist': () => import('./commands/project/use-dist.ts').then((m) => m.useDistCommand),
			},
		}),
		release: defineCommand({
			meta: {
				name: 'release',
				description: 'Commands for publishing releases from CI',
			},
			subCommands: {
				publish: () => import('./commands/release/publish.ts').then((m) => m.publishCommand),
				'check-branch-tip': () =>
					import('./commands/release/check-branch-tip.ts').then((m) => m.checkBranchTipCommand),
			},
		}),
	},
});

export async function run() {
	if (process.argv[2] === 'complete') {
		const { default: tab } = await import('@bomb.sh/tab/citty');
		await tab(main);
	}
	await runMain(main);
}
