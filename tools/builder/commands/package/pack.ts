import fs from 'node:fs/promises';
import path from 'node:path';
import { findProjectRoot } from '@baeta/workspace';
import { defineCommand } from 'citty';

const README = 'README.md';

export const prepackCommand = defineCommand({
	meta: {
		name: 'prepack',
		description: 'Copy the root README into the package before packing',
	},
	async run() {
		await fs.copyFile(
			path.join(findProjectRoot(), README),
			path.join(process.cwd(), README),
			fs.constants.COPYFILE_EXCL,
		);
	},
});

export const postpackCommand = defineCommand({
	meta: {
		name: 'postpack',
		description: 'Remove the README copied by prepack',
	},
	async run() {
		await fs.unlink(path.join(process.cwd(), README));
	},
});
