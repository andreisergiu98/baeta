import z from 'zod';

export type Action<Type extends string, Args, Response> = {
	type: Type;
	requestSchema: z.ZodObject<{
		type: z.ZodLiteral<Type>;
		args: z.Schema<Args>;
	}>;
	responseSchema: z.ZodObject<{
		type: z.ZodLiteral<Type>;
		response: z.Schema<Response>;
	}>;
};

function defineAction<T extends string, Req, Res>(
	type: T,
	request: z.Schema<Req>,
	response: z.Schema<Res>,
): Action<T, Req, Res> {
	return {
		type,
		requestSchema: z.object({
			type: z.literal(type),
			args: request,
		}),
		responseSchema: z.object({
			type: z.literal(type),
			response: response,
		}),
	};
}

const getAction = defineAction(
	'get',
	z.object({
		keys: z.array(z.string()),
	}),
	z.array(z.string().nullable()),
);

const saveAction = defineAction(
	'save',
	z.object({
		entries: z.array(z.object({ key: z.string(), value: z.string() })),
		expiresAt: z.number(),
		disableOverwrite: z.boolean(),
	}),
	z.void().optional(),
);

const saveWithPreviousAction = defineAction(
	'saveWithPrevious',
	z.object({
		entries: z.array(z.object({ key: z.string(), value: z.string() })),
		expiresAt: z.number(),
	}),
	z.array(z.string().nullable()),
);

const delAction = defineAction(
	'del',
	z.object({
		keys: z.array(z.string()),
	}),
	z.void().optional(),
);

const extendAction = defineAction(
	'extend',
	z.object({
		keys: z.array(z.string()),
		expiresAt: z.number(),
	}),
	z.void().optional(),
);

export const actions = [
	getAction,
	saveAction,
	saveWithPreviousAction,
	delAction,
	extendAction,
] as const;
