import {
	loadWorkspaceCatalogs,
	loadWorkspaceVersionsMap,
	type WorkspaceProject,
} from './project.ts';

interface SpecifierSources {
	workspaceVersions: Map<string, string>;
	defaultCatalog: Map<string, string>;
	namedCatalogs: Map<string, Map<string, string>>;
}

export async function loadSpecifierSources(project: WorkspaceProject): Promise<SpecifierSources> {
	return {
		workspaceVersions: loadWorkspaceVersionsMap(project),
		...(await loadWorkspaceCatalogs(project)),
	};
}

export function resolveSpecifier(
	pkgName: string,
	specifier: string,
	sources: SpecifierSources,
): string | null {
	if (isWorkspaceSpecifier(specifier)) {
		return resolveWorkspaceSpecifier(pkgName, specifier, sources.workspaceVersions);
	}
	if (isCatalogSpecifier(specifier)) {
		return resolveCatalogSpecifier(
			pkgName,
			specifier,
			sources.defaultCatalog,
			sources.namedCatalogs,
		);
	}
	return null;
}

function isWorkspaceSpecifier(specifier: string): specifier is `workspace:${string}` {
	return specifier.startsWith('workspace:');
}

function isCatalogSpecifier(specifier: string): specifier is `catalog:${string}` {
	return specifier.startsWith('catalog:');
}

function resolveWorkspaceSpecifier(
	pkgName: string,
	specifier: `workspace:${string}`,
	workspaceVersions: Map<string, string>,
): string {
	const actual = workspaceVersions.get(pkgName);
	if (!actual) {
		throw new Error(`"workspace:" used for "${pkgName}" but no matching workspace package found.`);
	}
	const range = specifier.split(':').at(1);
	if (range === '' || range === '*') return actual;
	if (range === '~') return `~${actual}`;
	return `^${actual}`;
}

function resolveCatalogSpecifier(
	pkgName: string,
	specifier: `catalog:${string}`,
	defaultCatalog: Map<string, string>,
	namedCatalogs: Map<string, Map<string, string>>,
): string {
	const catalogName = specifier.split(':').at(1);
	const isDefault = catalogName === '' || catalogName === 'default' || catalogName == null;

	if (isDefault) {
		const version = defaultCatalog.get(pkgName);
		if (version == null) {
			throw new Error(
				`"catalog:" used for "${pkgName}" but no entry found in the default catalog.`,
			);
		}
		return version;
	}

	const namedMap = namedCatalogs.get(catalogName);
	if (!namedMap) {
		throw new Error(
			`"catalog:${catalogName}" used for "${pkgName}" but no catalog named "${catalogName}" found.`,
		);
	}

	const version = namedMap.get(pkgName);
	if (version == null) {
		throw new Error(
			`"catalog:${catalogName}" used for "${pkgName}" but no entry found in catalog "${catalogName}".`,
		);
	}

	return version;
}
