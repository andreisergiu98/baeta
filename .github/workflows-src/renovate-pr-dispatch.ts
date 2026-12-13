import createWorkflow from 'github-actions-workflow-builder';
import { github } from 'github-actions-workflow-builder/context';
import {
	and,
	type ContextValue,
	eq,
	neq,
	startsWith,
} from 'github-actions-workflow-builder/lib/expression';
import { BOT_LOGIN, useRenovateDispatch } from './_shared/renovate-dispatch.ts';

export default createWorkflow(({ setWorkflowName, addJob, addTrigger, when, setPermissions }) => {
	setWorkflowName('Renovate PR Dispatch');
	addTrigger('pull_request_target', {
		types: ['edited', 'closed'],
	});
	setPermissions({
		actions: 'write',
	});
	when(and(startsWith(github.head_ref, 'renovate/'), prEditedByBot()), () => {
		addJob('renovate-dispatch', ({ add, setTimeout }) => {
			setTimeout(10);
			add(useRenovateDispatch());
		});
	});
});

function prEditedByBot() {
	const prEvent = github.event as ContextValue<{
		pull_request: {
			user: {
				login: string;
			};
		};
		sender: {
			login: string;
		};
	}>;
	return and(eq(prEvent.pull_request.user.login, BOT_LOGIN), neq(prEvent.sender.login, BOT_LOGIN));
}
