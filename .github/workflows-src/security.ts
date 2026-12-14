import createWorkflow from 'github-actions-workflow-builder';
import { github } from 'github-actions-workflow-builder/context';
import { interpolate } from 'github-actions-workflow-builder/lib/expression';
import { useSocketFirewall } from './_shared/actions.ts';
import { setupNode } from './_shared/setup.ts';

export default createWorkflow(
	({ setWorkflowName, setPermissions, setConcurrency, addTrigger, addJob }) => {
		setWorkflowName('Security');
		setPermissions({
			contents: 'read',
		});
		addTrigger('push', {
			branches: ['main', 'next'],
		});
		addTrigger('pull_request');
		addTrigger('workflow_dispatch');
		addTrigger('schedule', [
			{
				cron: '0 3 * * *',
			},
		]);
		setConcurrency({
			group: interpolate`${github.workflow}-\${{ github.head_ref || github.run_id }}`,
			cancelInProgress: true,
		});

		addJob('supply-chain-check', ({ setName, run, add, setTimeout }) => {
			setName('Supply chain check');
			setTimeout(10);
			add(setupNode({ skipInstall: true }));
			add(useSocketFirewall());
			run('sfw pnpm install --frozen-lockfile');
		});
	},
);
