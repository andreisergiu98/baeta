import { writeFile } from 'node:fs/promises';
import {
	loadSpecifierSources,
	loadWorkspaceManifest,
	loadWorkspaceProject,
	resolveSpecifier,
} from '@baeta/workspace';
import { defineCommand } from 'citty';

export const writeVersionsCommand = defineCommand({
	meta: {
		name: 'write-versions',
		description:
			'Write the versions of workspace or catalog dependencies for package to a file or stdout',
	},
	args: {
		target: {
			type: 'positional',
			description: 'Path to package.json, defaults to the one in the current directory',
			required: false,
		},
		out: {
			type: 'string',
			description: 'Destination file to write the versions json file, otherwise prints to stdout.',
			alias: 'o',
		},
	},
	async run({ args }) {
		const pkg = await loadWorkspaceManifest(args.target);
		const sources = await loadSpecifierSources(await loadWorkspaceProject());
		const fields = ['dependencies', 'devDependencies', 'peerDependencies'] as const;
		const results: Record<(typeof fields)[number], Record<string, string>> = {
			dependencies: {},
			devDependencies: {},
			peerDependencies: {},
		};

		for (const field of fields) {
			for (const [name, specifier] of Object.entries(pkg[field] ?? {})) {
				const version = resolveSpecifier(name, specifier, sources);
				if (version != null) {
					results[field][name] = version;
				}
			}
		}

		const output = JSON.stringify(results, null, 2);

		if (args.out) {
			await writeFile(args.out, output, 'utf-8');
		} else {
			process.stdout.write(output);
		}
	},
});
