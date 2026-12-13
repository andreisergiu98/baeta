import type { WorkspaceManifest } from './manifest.ts';
import type { Workspace } from './project.ts';

export interface WorkspaceRules {
	manifest: (manifest: WorkspaceManifest, workspace: Workspace) => WorkspaceManifest;
	tsconfig: (manifest: WorkspaceManifest, workspace: Workspace) => Record<string, unknown> | null;
	dependencies: (manifests: WorkspaceManifest[]) => string[];
}

export function setField(target: Record<string, unknown>, fieldPath: string, value: unknown) {
	const keys = fieldPath.split('.');
	let current = target;
	for (const [index, key] of keys.entries()) {
		if (key === '__proto__' || key === 'constructor') {
			throw new Error(`Invalid field path: ${fieldPath}`);
		}
		if (index === keys.length - 1) {
			if (value === undefined) {
				delete current[key];
			} else {
				current[key] = value;
			}
			return;
		}
		if (current[key] == null || typeof current[key] !== 'object') {
			current[key] = {};
		}
		current = current[key] as Record<string, unknown>;
	}
}
