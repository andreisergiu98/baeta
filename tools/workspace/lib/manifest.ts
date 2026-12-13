import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

export type WorkspaceManifest = z.infer<typeof LooseManifestSchema>;

type ManifestMode = keyof typeof manifestSchemas;

interface LoadWorkspaceManifestOptions<Mode extends ManifestMode> {
	mode?: Mode;
}

export async function loadWorkspaceManifest<Mode extends ManifestMode = 'loose'>(
	file = path.join(process.cwd(), 'package.json'),
	{ mode }: LoadWorkspaceManifestOptions<Mode> = {},
): Promise<z.infer<(typeof manifestSchemas)[Mode]>> {
	let content: unknown;
	try {
		content = JSON.parse(await readFile(file, 'utf-8'));
	} catch (error) {
		throw new Error(`Error loading package.json at ${file}: ${error}`, { cause: error });
	}
	const result = manifestSchemas[mode ?? 'loose'].safeParse(content);
	if (!result.success) {
		throw new Error(`Invalid package.json at ${file}:\n${z.prettifyError(result.error)}`);
	}
	return content as z.infer<(typeof manifestSchemas)[Mode]>;
}

const DependenciesSchema = z.record(z.string(), z.string());

const LooseManifestSchema = z.looseObject({
	name: z.string(),
	version: z.string().optional(),
	private: z.boolean().optional(),
	scripts: z.record(z.string(), z.string()).optional(),
	exports: z.record(z.string(), z.unknown()).optional(),
	dependencies: DependenciesSchema.optional(),
	devDependencies: DependenciesSchema.optional(),
	peerDependencies: DependenciesSchema.optional(),
});

const ExportsSchema = z.record(
	z.string(),
	z.strictObject({
		types: z.string(),
		default: z.string(),
	}),
);

const BinSchema = z.union([z.string(), z.record(z.string(), z.string())]);

const StrictManifestSchema = LooseManifestSchema.extend({
	exports: ExportsSchema.optional(),
	bin: BinSchema.optional(),
	publishConfig: z
		.looseObject({
			exports: ExportsSchema.optional(),
			bin: BinSchema.optional(),
		})
		.optional(),
});

const manifestSchemas = {
	loose: LooseManifestSchema,
	strict: StrictManifestSchema,
};
