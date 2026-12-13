import { loadWorkspaceProject, setWorkspaceCatalogEntry } from '@baeta/workspace';
import { defineCommand } from 'citty';
import symbols from 'log-symbols';

export const setCatalogCommand = defineCommand({
	meta: {
		name: 'set-catalog',
		description: 'Set a package version in a named catalog of pnpm-workspace.yaml',
	},
	args: {
		name: {
			type: 'positional',
			description: 'Package name to update (e.g. graphql)',
			required: true,
		},
		version: {
			type: 'positional',
			description: 'Version range to set (e.g. 16.6.0 or ^16.6.0)',
			required: true,
		},
		catalog: {
			type: 'string',
			description: 'Named catalog to edit',
			default: 'dev',
		},
	},
	async run({ args }) {
		const project = await loadWorkspaceProject();
		await setWorkspaceCatalogEntry(project, args.catalog, args.name, args.version);
		console.info(`${symbols.success} Set catalogs.${args.catalog}.${args.name} to ${args.version}`);
	},
});
