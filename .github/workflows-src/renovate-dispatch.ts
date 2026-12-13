import createWorkflow from 'github-actions-workflow-builder';
import { github } from 'github-actions-workflow-builder/context';
import {
	and,
	type ContextValue,
	eq,
	neq,
	or,
} from 'github-actions-workflow-builder/lib/expression';
import { BOT_LOGIN, useRenovateDispatch } from './_shared/renovate-dispatch.ts';

export default createWorkflow(({ setWorkflowName, addJob, addTrigger, when, setPermissions }) => {
	setWorkflowName('Renovate Dispatch');
	addTrigger('schedule', [
		{
			cron: '0 */4 * * *',
		},
	]);
	addTrigger('push', {
		branches: ['main'],
		paths: ['.github/renovate.json', '.github/workflows/renovate.yml'],
	});
	addTrigger('issues', {
		types: ['edited', 'closed'],
	});
	setPermissions({
		contents: 'read',
		actions: 'write',
	});
	when(or(neq(github.event_name, 'issues'), issueEditedByBot()), () => {
		addJob('renovate-dispatch', ({ add, setTimeout }) => {
			setTimeout(10);
			add(useRenovateDispatch());
		});
	});
});

function issueEditedByBot() {
	const issueEvent = github.event as ContextValue<{
		issue: {
			user: {
				login: string;
			};
		};
		sender: {
			login: string;
		};
	}>;
	return and(eq(issueEvent.issue.user.login, BOT_LOGIN), neq(issueEvent.sender.login, BOT_LOGIN));
}
