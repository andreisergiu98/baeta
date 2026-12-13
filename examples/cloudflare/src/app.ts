import { createApplication } from '@baeta/core';
import { createYoga } from 'graphql-yoga';
import { Hono } from 'hono';
import sources from './modules/index.ts';
import type { Context } from './types/context.ts';

export type Env = {};

const baeta = createApplication({
	sources,
});

const yoga = createYoga({
	schema: baeta.schema,
});

function handleGraphql(request: Request, _env: Env, ctx: ExecutionContext) {
	const context: Context = {
		userId: 'id-0',
		executionCtx: ctx,
		waitUntil: (promise) => ctx.waitUntil(promise),
	};
	return yoga.fetch(request, context);
}

const router = new Hono<{ Bindings: Env }>();

router.get('/graphql', (ctx) => {
	return handleGraphql(ctx.req.raw, ctx.env, ctx.executionCtx);
});

router.post('/graphql', (ctx) => {
	return handleGraphql(ctx.req.raw, ctx.env, ctx.executionCtx);
});

console.log(router.routes);

export default router;
