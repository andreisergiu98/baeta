import type { JobReference } from 'github-actions-workflow-builder';
import { needs, type NeedsJobContext } from 'github-actions-workflow-builder/context';
import type { ContextValue } from 'github-actions-workflow-builder/lib/ContextValue';

export function jobNeeds<T>(job: JobReference<T>): ContextValue<NeedsJobContext<T>> {
	return needs[job.name] as unknown as ContextValue<NeedsJobContext<T>>;
}

export interface JobEnvironment {
	name: string;
	url?: string;
}

export function setJobEnvironment(
	workflow: { jobs: Record<string, Record<string, unknown>> },
	jobId: string,
	environment: JobEnvironment,
): void {
	const job = workflow.jobs[jobId];
	if (!job) {
		throw new Error(`Cannot set environment: job "${jobId}" does not exist`);
	}
	job.environment = environment;
}
