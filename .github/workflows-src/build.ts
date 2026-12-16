import createWorkflow from 'github-actions-workflow-builder';
import { github, needs, secrets } from 'github-actions-workflow-builder/context';
import {
	always,
	and,
	cancelled,
	eq,
	interpolate,
	joinStrings,
	neq,
	not,
	or,
	startsWith,
	toJSON,
} from 'github-actions-workflow-builder/lib/expression';
import {
	useChangesets,
	useDownloadArtifact,
	useDeployPages,
	useUploadArtifact,
	useUploadPagesArtifact,
} from './_shared/actions.ts';
import { useBaetaBotToken } from './_shared/bot-token.ts';
import { jobNeeds, setJobEnvironment } from './_shared/jobs.ts';
import { setTargetMatrix } from './_shared/matrix.ts';
import { redisHttpService, redisService, valkeyService } from './_shared/services.ts';
import { pnpmInstall, setupNode } from './_shared/setup.ts';
import { E2E, UNIT } from './_shared/targets.ts';

const WEBSITE_BRANCH = 'next';

const workflow = createWorkflow(
	({ setWorkflowName, setPermissions, setConcurrency, addTrigger, addJob, whenTrigger, when }) => {
		setPermissions({
			contents: 'read',
		});
		setWorkflowName('Build');
		addTrigger('push', {
			branches: ['main', 'next'],
		});
		addTrigger('pull_request');
		addTrigger('workflow_dispatch', {
			inputs: {
				tag: {
					description: 'Release tag',
					required: true,
					default: 'alpha',
				},
			},
		});

		setConcurrency({
			group: interpolate`${github.workflow}-\${{ github.head_ref || github.run_id }}`,
			cancelInProgress: true,
		});

		const isPublishPR = startsWith(github.head_ref, 'changeset-release/');
		const runtimeChecks = not(isPublishPR);

		const buildJob = when(runtimeChecks, () =>
			addJob('build', ({ setName, setTimeout, add, run }) => {
				setName('Build');
				setTimeout(10);
				add(setupNode());
				run('pnpm build');
				add(
					useUploadArtifact({
						stepName: 'Upload package dist',
						name: 'package-dist',
						path: 'packages/*/dist',
						ifNoFilesFound: 'error',
						retentionDays: 1,
					}),
				);
			}),
		);

		const typesJob = addJob('types', ({ setName, setTimeout, add, run, when }) => {
			setName('Types & lint');
			setTimeout(10);
			add(setupNode());
			when(not(cancelled()), () => {
				run('Check types', 'pnpm check:types');
				run('Check linting', 'pnpm check:linting');
				run('Check formatting', 'pnpm check:formatting');
			});
		});

		const workspaceJob = addJob('workspace', ({ setName, setTimeout, add, run, when }) => {
			setName('Workspace');
			setTimeout(10);
			add(setupNode({ verifyLockfile: true }));
			when(not(cancelled()), () => {
				run('Check dependencies', 'pnpm check:deps');
				run('Check package constraints', 'pnpm check:workspaces');
				run('Check duplicate dependencies', 'pnpm dedupe --check');
				run('Build examples', 'pnpm examples:build');
				run('Check examples types', 'pnpm examples:types');
			});
		});

		const unitJob = when(runtimeChecks, () =>
			addJob('unit', ({ setName, setTimeout, setMachineType, add, run, when }) => {
				const matrix = add(setTargetMatrix('Unit', UNIT, { failFast: false }));
				setName(`${matrix.name}`);
				setMachineType(`${matrix.os}`);
				setTimeout(10);
				add(redisService(65535));
				add(valkeyService(65534));
				add(redisHttpService(60080));
				add(setupNode({ node: matrix }));
				when(neq(matrix.graphql, ''), () => {
					run(interpolate`pnpm builder project set-catalog graphql ${matrix.graphql}`);
					add(pnpmInstall({ allowLockfileUpdate: true }));
				});
				run('pnpm check:tests');
			}),
		);

		const e2eJob = when(runtimeChecks, () =>
			addJob('e2e', ({ setName, setTimeout, setMachineType, addDependencies, add, run, when }) => {
				const matrix = add(setTargetMatrix('E2E', E2E, { failFast: false }));
				setName(`${matrix.name}`);
				setMachineType(`${matrix.os}`);
				setTimeout(10);
				addDependencies(buildJob);
				add(setupNode({ node: matrix }));
				add(
					useDownloadArtifact({
						stepName: 'Download package dist',
						name: 'package-dist',
						path: 'packages',
					}),
				);
				run('pnpm builder project use-dist');
				when(neq(matrix.graphql, ''), () => {
					run(interpolate`pnpm builder project set-catalog graphql ${matrix.graphql}`);
				});
				add(pnpmInstall({ allowLockfileUpdate: true }));
				run('pnpm check:e2e:setup');
				run('pnpm check:e2e:run');
			}),
		);

		const websiteJob = when(runtimeChecks, () =>
			addJob('website', ({ setName, setTimeout, add, run, when }) => {
				setName('Website');
				setTimeout(15);
				add(setupNode());
				run('Generate API reference', 'pnpm docs:generate');
				run('Check types', 'pnpm docs:types');
				run('Build website', 'pnpm docs:build');
				when(eq(github.ref, `refs/heads/${WEBSITE_BRANCH}`), () => {
					add(
						useUploadPagesArtifact({
							stepName: 'Upload website',
							path: 'website/build',
						}),
					);
				});
			}),
		);

		const checks = [buildJob, typesJob, workspaceJob, unitJob, e2eJob, websiteJob];

		when(always(), () => {
			addJob('all-checks', ({ setName, setTimeout, addDependencies, run }) => {
				setName('All checks');
				setTimeout(5);
				addDependencies(...checks);
				run(
					'Check job results',
					`echo "$NEEDS" | jq -e 'map_values(.result) | ., all(. == "success" or . == "skipped")'`,
					{
						env: {
							NEEDS: toJSON(needs),
						},
					},
				);
			});
		});

		whenTrigger('push', (event) => {
			when(
				and(
					or(eq(event.ref, 'refs/heads/main'), eq(event.ref, 'refs/heads/next')),
					eq(github.repository, 'andreisergiu98/baeta'),
				),
				() => {
					const publishJob = addJob(
						'publish',
						({
							setName,
							setTimeout,
							add,
							run,
							when,
							addDependencies,
							setPermissions,
							setConcurrency,
						}) => {
							setConcurrency({
								group: 'publish-packages',
								cancelInProgress: false,
							});
							setPermissions({
								contents: 'write',
								'pull-requests': 'write',
								'id-token': 'write',
							});
							addDependencies(...checks);
							setName('Publish packages or open PR');
							setTimeout(30);
							add(setupNode());

							const branchTip = run<{ isTip: boolean }>(
								'Check branch tip',
								'pnpm builder release check-branch-tip',
								{
									env: {
										GITHUB_TOKEN: secrets.GITHUB_TOKEN,
									},
									jsonOutputs: true,
								},
							);

							const changesets = when(eq(branchTip.outputs.isTip, true), () => {
								const getToken = add(useBaetaBotToken());
								return add(
									useChangesets({
										publishCommand:
											'pnpm builder release publish --ci --create-release --create-tags --check-branch=${{ github.ref_name }}',
										versionCommand: 'pnpm changeset version',
										commitMessage: 'chore: publish packages',
										prTitle: 'chore: publish packages',
										prDraft: 'create',
										createPRToken: getToken.token,
										createReleaseToken: secrets.GITHUB_TOKEN,
									}),
								);
							});

							return {
								isRelease: changesets.isRelease,
							};
						},
					);

					when(
						and(
							eq(github.ref, `refs/heads/${WEBSITE_BRANCH}`),
							eq(jobNeeds(publishJob).outputs.isRelease, true),
						),
						() => {
							addJob(
								'deploy-website',
								({ setName, setTimeout, setPermissions, setConcurrency, addDependencies, add }) => {
									setName('Deploy website');
									setTimeout(10);
									setConcurrency({
										group: 'deploy-website',
										cancelInProgress: false,
									});
									setPermissions({
										pages: 'write',
										'id-token': 'write',
									});
									addDependencies(publishJob);
									add(useDeployPages({ stepName: 'Deploy website' }));
								},
							);
						},
					);
				},
			);
		});

		whenTrigger('workflow_dispatch', (event) => {
			when(eq(github.repository, 'andreisergiu98/baeta'), () => {
				addJob(
					'publish-snapshot',
					({
						setName,
						setTimeout,
						setPermissions,
						setConcurrency,
						add,
						run,
						addDependencies,
						when,
					}) => {
						setConcurrency({
							group: interpolate`${github.workflow}-${github.ref}-snapshots`,
							cancelInProgress: false,
						});
						setPermissions({
							'id-token': 'write',
						});
						addDependencies(...checks);
						setName('Publish snapshot packages');
						setTimeout(30);
						add(setupNode());
						const prIdJob = run<{ pr: number }>(
							'Get PR number',
							joinStrings(
								[
									'PR_NUMBER=$(gh pr list \\',
									'  --head $BRANCH \\',
									interpolate`  --repo ${github.repository} \\`,
									'  --json number \\',
									'  --jq ".[0].number")',
									'echo "pr=$PR_NUMBER" >> $GITHUB_OUTPUT',
								],
								'\n',
							),
							{
								shell: 'bash',
								env: {
									BRANCH: '${{ github.ref_name }}',
									GITHUB_TOKEN: secrets.GITHUB_TOKEN,
								},
							},
						);
						when(
							and(
								neq(prIdJob.outputs.pr, ''),
								neq(prIdJob.outputs.pr, null),
								startsWith(event.inputs.tag, 'alpha'),
							),
							() => {
								run(
									'Publish snapshot',
									joinStrings(
										[
											interpolate`pnpm changeset version --snapshot ${prIdJob.outputs.pr}`,
											'if [[ `git status --porcelain` ]]; then',
											`  echo "Changes detected, publishing snapshot"`,
											'else',
											'  echo "::error::No changesets detected, skipping snapshot"',
											'  exit 1',
											'fi',
											interpolate`pnpm builder release publish --ci --tag=${event.inputs.tag}`,
										],
										'\n',
									),
									{
										shell: 'bash',
										env: {
											GITHUB_TOKEN: secrets.GITHUB_TOKEN,
										},
									},
								);
							},
						);
					},
				);
			});
		});
	},
);

setJobEnvironment(workflow, 'deploy-website', {
	name: 'github-pages',
	url: 'https://baeta.io',
});

export default workflow;
