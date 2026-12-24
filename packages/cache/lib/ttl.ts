export function assertValidTtl(ttlMs: number | undefined, owner: string) {
	if (ttlMs !== undefined && (!Number.isSafeInteger(ttlMs) || ttlMs <= 0)) {
		throw new Error(
			`Invalid ttlMs for ${owner}: ${ttlMs}. Expected a positive integer number of milliseconds.`,
		);
	}
}
