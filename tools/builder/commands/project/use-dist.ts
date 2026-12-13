import { defineCommand } from 'citty';
import { applyDistLinks, restoreDistLinks } from '../../lib/dist-link.ts';

export const useDistCommand = defineCommand({
	meta: {
		name: 'use-dist',
		description: 'Switch to dist exports for all packages',
	},
	args: {
		restore: {
			type: 'boolean',
			description: 'Restore the packages to their state before use-dist',
			default: false,
		},
	},
	async run({ args }) {
		if (args.restore) {
			await restoreDistLinks();
		} else {
			await applyDistLinks();
		}
	},
});
