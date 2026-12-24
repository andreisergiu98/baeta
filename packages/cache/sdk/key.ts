export interface CacheKey<Kind extends string = string> {
	kind: Kind;
	key: string;
}
