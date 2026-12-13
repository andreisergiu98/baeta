import { defineConfig } from 'oxlint';
import ignorePatterns from './shared-ignores.ts';

export default defineConfig({
	plugins: ['eslint', 'typescript', 'import'],
	categories: {
		correctness: 'error',
	},
	options: {
		typeAware: true,
		reportUnusedDisableDirectives: 'warn',
	},
	env: {
		builtin: true,
		node: true,
	},
	ignorePatterns,
	rules: {
		'no-unused-expressions': ['error', { allowTaggedTemplates: true }],
		'typescript/restrict-template-expressions': 'off',

		'default-param-last': 'error',
		'no-else-return': 'error',
		'no-param-reassign': 'error',
		'one-var': ['error', 'never'],
		'import/extensions': ['error', 'ignorePackages', { checkTypeImports: false }],
		'import/no-cycle': 'error',
		'typescript/consistent-type-imports': [
			'error',
			{ fixStyle: 'inline-type-imports', disallowTypeAnnotations: false },
		],
		'typescript/no-inferrable-types': 'error',
		'typescript/no-misused-promises': 'error',
		'typescript/no-unnecessary-template-expression': 'error',
		'typescript/no-unnecessary-type-assertion': 'error',
		'typescript/only-throw-error': 'error',
		'typescript/prefer-enum-initializers': 'error',
		'typescript/return-await': ['error', 'always'],
		'typescript/switch-exhaustiveness-check': 'error',
	},
	overrides: [
		{
			files: ['.github/workflows-src/**'],
			rules: {
				'typescript/no-base-to-string': 'off',
				'typescript/unbound-method': 'off',
			},
		},
		{
			files: ['website/**/*.{jsx,tsx}'],
			plugins: ['react'],
			rules: {
				'react/rules-of-hooks': 'error',
			},
		},
	],
});
