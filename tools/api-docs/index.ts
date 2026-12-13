import fs from 'node:fs/promises';
import path from 'node:path';
import type { TypeDocOptions } from 'typedoc';
import * as TypeDoc from 'typedoc';
import type { PluginOptions as DocusaurusThemePluginOptions } from 'typedoc-docusaurus-theme';
import { load as loadDocusaurusTheme } from 'typedoc-docusaurus-theme';
import type { PluginOptions as MarkdownPluginOptions } from 'typedoc-plugin-markdown';
import { load as loadMarkdownPlugin } from 'typedoc-plugin-markdown';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DOCS_DIR = path.join(ROOT, 'website/docs');
const OUT_DIR = path.join(DOCS_DIR, 'api');
const PACKAGES_DIR = path.join(ROOT, 'packages');

const noRm = process.argv.includes('--no-rm');

await generateDocs();

async function generateDocs() {
	if (!noRm) {
		await fs.rm(OUT_DIR, { recursive: true, force: true });
	}

	const packagesDir = await fs.readdir(PACKAGES_DIR, { withFileTypes: true });
	const dirs = packagesDir.filter((dirent) => dirent.isDirectory()).map((dirent) => dirent.name);

	const plugin = [loadMarkdownPlugin, loadDocusaurusTheme] as unknown as TypeDocOptions['plugin'];

	const options: TypeDocOptions & MarkdownPluginOptions & DocusaurusThemePluginOptions = {
		out: OUT_DIR,
		docsPath: DOCS_DIR,
		entryPoints: dirs.map((dir) => path.join(PACKAGES_DIR, dir)),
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
}
