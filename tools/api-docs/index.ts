import fs from 'node:fs/promises';
import path from 'node:path';
import type { TypeDocOptions } from 'typedoc';
import * as TypeDoc from 'typedoc';
import type { PluginOptions as DocusaurusThemePluginOptions } from 'typedoc-docusaurus-theme';
import { load as loadDocusaurusTheme } from 'typedoc-docusaurus-theme';
import type { PluginOptions as MarkdownPluginOptions } from 'typedoc-plugin-markdown';
import { load as loadMarkdownPlugin } from 'typedoc-plugin-markdown';

export interface ApiDocsOptions {
	packageDirs: string[];
	docsDir: string;
}

export async function generateApiDocs({ packageDirs, docsDir }: ApiDocsOptions): Promise<string> {
	const outDir = path.join(docsDir, 'api');
	await fs.rm(outDir, { recursive: true, force: true });

	const plugin = [loadMarkdownPlugin, loadDocusaurusTheme] as unknown as TypeDocOptions['plugin'];

	const options: TypeDocOptions & MarkdownPluginOptions & DocusaurusThemePluginOptions = {
		out: outDir,
		docsPath: docsDir,
		entryPoints: packageDirs,
		entryPointStrategy: 'packages',
		plugin,
		readme: 'none',
		excludeExternals: true,
		disableSources: true,
		entryFileName: 'index.md',
		hidePageHeader: true,
		hideBreadcrumbs: true,
		excludeScopesInPaths: true,
		parametersFormat: 'htmlTable',
		propertiesFormat: 'htmlTable',
		typeDeclarationFormat: 'htmlTable',
		enumMembersFormat: 'htmlTable',
		pageTitleTemplates: {
			index: (args) => args.projectName,
			member: (args) => args.name,
			module: (args) => args.name,
		},
		sidebar: {
			pretty: true,
			typescript: true,
			autoConfiguration: true,
			deprecatedItemClassName: 'typedoc-sidebar-item-deprecated',
		},
	};

	const app = await TypeDoc.Application.bootstrapWithPlugins(options);

	const project = await app.convert();

	if (!project) {
		throw new Error('Failed to convert project');
	}

	await app.generateOutputs(project);

	return outDir;
}
