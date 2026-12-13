import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { loadWorkspaceProject, type WorkspaceManifest } from '@baeta/workspace';
import { workspaceRules } from '@baeta/workspace-config/workspace-rules';
import { defineCommand } from 'citty';
import symbols from 'log-symbols';

export const checkCommand = defineCommand({
	meta: {
		name: 'check',
		description: 'Check package.json and tsconfig.json files in all workspaces',
	},
	args: {
		fix: {
			type: 'boolean',
			description: 'Write the expected files',
			default: false,
		},
	},
	async run({ args }) {
		const project = await loadWorkspaceProject();
		const problems: string[] = [];
		const manifests: WorkspaceManifest[] = [];
		let fixed = 0;

		for (const workspace of project.workspaces) {
			const manifest = workspaceRules.manifest(structuredClone(workspace.manifest), workspace);
			manifests.push(manifest);

			const files: { file: string; actual: unknown; expected: unknown }[] = [
				{
					file: path.join(workspace.cwd, 'package.json'),
					actual: workspace.manifest,
					expected: manifest,
				},
			];

			const tsconfig = workspaceRules.tsconfig(manifest, workspace);
			if (tsconfig != null) {
				const file = path.join(workspace.cwd, 'tsconfig.json');
				const actual = await readFile(file, 'utf-8').then(JSON.parse, () => undefined);
				files.push({ file, actual, expected: tsconfig });
			}

			for (const { file, actual, expected } of files) {
				const diffs = diffFields(actual, expected);
				if (diffs.length === 0) {
					continue;
				}
				if (args.fix) {
					await writeJson(file, expected);
					fixed++;
				} else {
					const relative = path.relative(project.cwd, file);
					problems.push(...diffs.map((diff) => `${relative}: ${diff}`));
				}
			}
		}

		problems.push(...workspaceRules.dependencies(manifests));

		if (fixed > 0) {
			console.info(`${symbols.success} Fixed ${fixed} files`);
		}
		for (const problem of problems) {
			console.error(`${symbols.error} ${problem}`);
		}
		if (problems.length > 0) {
			throw new Error('Workspace checks failed');
		}
		if (fixed === 0) {
			console.info(`${symbols.success} All workspaces pass`);
		}
	},
});

function isObject(value: unknown): value is Record<string, unknown> {
	return value != null && typeof value === 'object' && !Array.isArray(value);
}

function diffFields(actual: unknown, expected: unknown, fieldPath: string[] = []): string[] {
	if (isDeepStrictEqual(actual, expected)) {
		return [];
	}
	if (isObject(actual) && isObject(expected)) {
		const keys = new Set([...Object.keys(actual), ...Object.keys(expected)]);
		return [...keys].flatMap((key) => diffFields(actual[key], expected[key], [...fieldPath, key]));
	}
	const format = (value: unknown) => JSON.stringify(value) ?? 'absent';
	return [`${fieldPath.join('.')} should be ${format(expected)}, found ${format(actual)}`];
}

function writeJson(file: string, value: unknown) {
	return writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}
