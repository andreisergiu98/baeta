import path from 'node:path';
import { generateApiDocs } from '@baeta/api-docs';
import { loadWorkspaceProject } from '@baeta/workspace';
import { defineCommand } from 'citty';
import symbols from 'log-symbols';

export const generateDocsCommand = defineCommand({
	meta: {
		name: 'generate',
		description:
			'Generate the API reference of public packages with typedocOptions into website/docs/api',
	},
	async run() {
		const project = await loadWorkspaceProject();
		const packageDirs = project.workspaces
			.filter(({ manifest }) => manifest.private !== true && manifest.typedocOptions != null)
			.map((workspace) => workspace.cwd)
			.sort();
		const outDir = await generateApiDocs({
			packageDirs,
			docsDir: path.join(project.cwd, 'website', 'docs'),
		});
		console.log(
			`${symbols.success} Generated API reference in ${path.relative(project.cwd, outDir)}`,
		);
	},
});
