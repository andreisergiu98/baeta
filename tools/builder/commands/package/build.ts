import { loadWorkspaceManifest } from '@baeta/workspace';
import { defineCommand } from 'citty';
import ora from 'ora';
import { build } from 'tsdown';

export const buildCommand = defineCommand({
	meta: {
		name: 'build',
		description: 'Build package for publishing',
	},
	async run() {
		const pkg = await loadWorkspaceManifest();
		const buildSpinner = ora(`Building package ${pkg.name}...`).start();
		await build({
			logLevel: 'warn',
		})
			.then(() => {
				if (process.exitCode) {
					throw new Error(`tsdown reported errors for package ${pkg.name}`);
				}
				buildSpinner.succeed(`Package ${pkg.name} built successfully`);
			})
			.catch((error) => {
				buildSpinner.fail(`Package ${pkg.name} build failed`);
				throw error;
			});
	},
});
