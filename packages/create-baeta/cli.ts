#!/usr/bin/env node

import { defineCommand, runMain } from 'citty';
import semver from 'semver';
import { packageManagers, templates } from './lib/constants.ts';
import { handler } from './lib/handler.ts';
import { logger } from './lib/logger.ts';
import { engines, version } from './package.json';

const requiredVersion = engines.node;

if (!semver.satisfies(process.version, requiredVersion)) {
	logger.warn`You are using Node.js number=${process.version}, which is not supported. Requirement: Node.js number=${requiredVersion}.`;
}

const main = defineCommand({
	meta: { name: 'create-baeta', version, description: 'Initialize Baeta application' },
	args: {
		'app-name': {
			type: 'positional',
			description: 'Name of the app',
			required: false,
		},
		template: {
			type: 'positional',
			description: `Template to use: ${templates.join(', ')}`,
			required: false,
		},
		'root-dir': {
			type: 'positional',
			description: 'Root directory',
			default: '.',
		},
		'package-manager': {
			type: 'enum',
			alias: 'p',
			description: 'The package manager used to install dependencies.',
			options: packageManagers,
		},
		'skip-install': {
			type: 'boolean',
			alias: 's',
			description: 'Do not run package manager immediately after scaffolding',
		},
	},
	run: async ({ args }) => {
		try {
			await handler({
				appName: args['app-name'],
				template: args.template,
				rootDir: args['root-dir'],
				packageManager: args['package-manager'],
				skipInstall: args['skip-install'],
			});
		} catch (error) {
			logger.error(error instanceof Error ? error.message : error);
			process.exitCode = 1;
		}
	},
});

await runMain(main);
