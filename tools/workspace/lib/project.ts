import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseDocument, parse as parseYaml } from 'yaml';
import z from 'zod';
import { loadWorkspaceManifest, type WorkspaceManifest } from './manifest.ts';

export interface Workspace {
	cwd: string;
	relativeCwd: string;
	manifest: WorkspaceManifest;
}

export interface WorkspaceProject {
	cwd: string;
	workspaces: Workspace[];
}

export interface PublicWorkspacePackage {
	name: string;
	version: string;
	dir: string;
}

export async function loadWorkspaceProject(): Promise<WorkspaceProject> {
	const projectCwd = findProjectRoot();
	const { packages } = await loadWorkspaceFile(projectCwd);

	const relativeCwds = ['.'];
	for (const pattern of packages) {
		relativeCwds.push(...(await expandPattern(projectCwd, pattern)));
	}

	const workspaces = await Promise.all(
		[...new Set(relativeCwds)].map((relativeCwd) => loadWorkspace(projectCwd, relativeCwd)),
	);

	return {
		cwd: projectCwd,
		workspaces: workspaces.filter((workspace) => workspace != null),
	};
}

export function findProjectRoot(from = process.cwd()): string {
	let dir = path.resolve(from);
	while (!existsSync(path.join(dir, WORKSPACE_FILE))) {
		const parent = path.dirname(dir);
		if (parent === dir) {
			throw new Error(`Could not find ${WORKSPACE_FILE} in ${from} or any parent directory`);
		}
		dir = parent;
	}
	return dir;
}

export function getPublicWorkspacePackages(project: WorkspaceProject): PublicWorkspacePackage[] {
	const packages: PublicWorkspacePackage[] = [];
	for (const workspace of topologicalSort(project.workspaces)) {
		if (workspace.manifest.private === true) {
			continue;
		}
		if (workspace.manifest.version == null) {
			throw new Error(`Workspace at ${workspace.cwd} does not have a version in its manifest`);
		}
		packages.push({
			name: workspace.manifest.name,
			version: workspace.manifest.version,
			dir: workspace.cwd,
		});
	}
	return packages;
}

export async function loadWorkspaceCatalogs(project: WorkspaceProject): Promise<{
	defaultCatalog: Map<string, string>;
	namedCatalogs: Map<string, Map<string, string>>;
}> {
	const { catalog, catalogs } = await loadWorkspaceFile(project.cwd);
	return {
		defaultCatalog: new Map(Object.entries(catalog ?? {})),
		namedCatalogs: new Map(
			Object.entries(catalogs ?? {}).map(([name, entries]) => [
				name,
				new Map(Object.entries(entries)),
			]),
		),
	};
}

export async function setWorkspaceCatalogEntry(
	project: WorkspaceProject,
	catalog: string,
	name: string,
	version: string,
): Promise<void> {
	const file = path.join(project.cwd, WORKSPACE_FILE);
	const doc = parseDocument(await readFile(file, 'utf-8'));
	const keyPath = ['catalogs', catalog, name];
	if (doc.getIn(keyPath) == null) {
		throw new Error(`No catalog entry for "${name}" in catalogs.${catalog} of ${WORKSPACE_FILE}`);
	}
	doc.setIn(keyPath, version);
	await writeFile(file, doc.toString());
}

export function loadWorkspaceVersionsMap(project: WorkspaceProject): Map<string, string> {
	const workspaceVersions = new Map<string, string>();
	for (const { manifest } of project.workspaces) {
		if (!manifest.version) continue;
		workspaceVersions.set(manifest.name, manifest.version);
	}
	return workspaceVersions;
}

const WORKSPACE_FILE = 'pnpm-workspace.yaml';

const WorkspaceFileSchema = z.object({
	packages: z.array(z.string()).default([]),
	catalog: z.record(z.string(), z.string()).optional(),
	catalogs: z.record(z.string(), z.record(z.string(), z.string())).optional(),
});

async function loadWorkspaceFile(projectCwd: string) {
	const content = await readFile(path.join(projectCwd, WORKSPACE_FILE), 'utf8');
	return WorkspaceFileSchema.parse(parseYaml(content) ?? {});
}

async function expandPattern(projectCwd: string, pattern: string): Promise<string[]> {
	if (!pattern.endsWith('/*')) {
		return [pattern];
	}
	const parent = pattern.slice(0, -2);
	const entries = await readdir(path.join(projectCwd, parent), { withFileTypes: true }).catch(
		() => [],
	);
	return entries
		.filter((entry) => entry.isDirectory())
		.map((entry) => `${parent}/${entry.name}`)
		.sort();
}

async function loadWorkspace(projectCwd: string, relativeCwd: string): Promise<Workspace | null> {
	const cwd = path.join(projectCwd, relativeCwd);
	const file = path.join(cwd, 'package.json');
	if (!existsSync(file)) {
		return null;
	}
	return { cwd, relativeCwd, manifest: await loadWorkspaceManifest(file) };
}

function topologicalSort(workspaces: Workspace[]): Workspace[] {
	const targetSet = new Set(workspaces);
	const nameToWorkspace = new Map<string, Workspace>();

	for (const ws of workspaces) {
		nameToWorkspace.set(ws.manifest.name, ws);
	}

	const remaining = new Map<Workspace, Set<Workspace>>();
	for (const workspace of workspaces) {
		const deps = new Set<Workspace>();
		const allDeps = [
			...Object.keys(workspace.manifest.dependencies ?? {}),
			...Object.keys(workspace.manifest.peerDependencies ?? {}),
		];
		for (const dep of allDeps) {
			const depWorkspace = nameToWorkspace.get(dep);
			if (depWorkspace && targetSet.has(depWorkspace)) {
				deps.add(depWorkspace);
			}
		}
		remaining.set(workspace, deps);
	}

	const sorted: Workspace[] = [];
	while (remaining.size > 0) {
		const ready = [...remaining.entries()].filter(([_, deps]) => deps.size === 0).map(([ws]) => ws);
		if (ready.length === 0) {
			throw new Error('Circular dependency detected in publish set');
		}
		for (const workspace of ready) {
			sorted.push(workspace);
			remaining.delete(workspace);
		}
		for (const deps of remaining.values()) {
			for (const workspace of ready) {
				deps.delete(workspace);
			}
		}
	}

	const createBaetaWorkspace = sorted.find((ws) => ws.manifest.name === 'create-baeta');
	if (!createBaetaWorkspace) return sorted;

	return [...sorted.filter((ws) => ws !== createBaetaWorkspace), createBaetaWorkspace];
}
