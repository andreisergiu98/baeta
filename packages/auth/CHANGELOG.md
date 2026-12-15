# @baeta/auth

## 2.0.0-next.19

### Minor Changes

- All auth checks, including `auth()` and `authAfter()` on types and fields, now run as top-level middlewares at `authAppPlugin`'s position, so plugin order applies to them. by [@andreisergiu98](https://github.com/andreisergiu98) in [#691](https://github.com/andreisergiu98/baeta/pull/691)
  Boolean scopes such as `auth(scope.isLoggedIn)` and default scopes now hit the scope cache.
  `authAfter` checks default scopes before the resolver, and using it on a Mutation or a subscription's `subscribe` fails when the application is created.
  Nested `rule.or` failures keep their error codes, and `rule.race` fails with every rule's error, like `rule.or`, instead of a new `ForbiddenError`.

- Support custom root types declared with `schema { query mutation subscription }`. The generated sources now include `roots`, which `createApplication` requires and checks against the schema. by [@andreisergiu98](https://github.com/andreisergiu98) in [#692](https://github.com/andreisergiu98/baeta/pull/692)

### Patch Changes

- Updated dependencies [[`1f7d6cd`](https://github.com/andreisergiu98/baeta/commit/1f7d6cdf9ffdba0fc9d8f10b1fcbeba39c992faa), [`498d138`](https://github.com/andreisergiu98/baeta/commit/498d1380eecdbf66370243194be768b1b8a821db), [`c143c07`](https://github.com/andreisergiu98/baeta/commit/c143c07bd29c7725b979a06de684bea80b93644b)]:
  - @baeta/core@2.0.0-next.19
  - @baeta/errors@2.0.0-next.19
  - @baeta/promises@2.0.0-next.19

## 2.0.0-next.18

### Patch Changes

- Auth middlewares run synchronously when everything they depend on is sync or already cached: the function passed to `createAuth`, the scope loaders a rule touches, rule and grant functions, and the resolver. Resolved async scope results are cached as plain booleans, so only the first check of a scope in a request waits on its loader. by [@andreisergiu98](https://github.com/andreisergiu98) in [#675](https://github.com/andreisergiu98/baeta/pull/675)
- Updated dependencies [[`96ac140`](https://github.com/andreisergiu98/baeta/commit/96ac1406626568d521ce149813ba849f99f2116b), [`f3f2dc9`](https://github.com/andreisergiu98/baeta/commit/f3f2dc9ff29eab02d7d3b36b68e39c2a757a0e9c), [`6e7f5b1`](https://github.com/andreisergiu98/baeta/commit/6e7f5b12f9047c0443be6711f949e91f0d6fea38), [`07d5a7a`](https://github.com/andreisergiu98/baeta/commit/07d5a7a0c7721010cbf6257f5e72ee80e7e2f7c0), [`fd2419f`](https://github.com/andreisergiu98/baeta/commit/fd2419fc692b1c1682da6e8c0d0e4383753b2271), [`dcd7b14`](https://github.com/andreisergiu98/baeta/commit/dcd7b149e3ee9be648ae422ae263a2822bf3f4ae), [`343f3d5`](https://github.com/andreisergiu98/baeta/commit/343f3d54d6fc68f384a4f9d6482c0d63462acf95), [`bc2d3d6`](https://github.com/andreisergiu98/baeta/commit/bc2d3d67b3280c669551a65304553d13e98c9010)]:
  - @baeta/core@2.0.0-next.18
  - @baeta/promises@2.0.0-next.18
  - @baeta/errors@2.0.0-next.18

## 2.0.0-next.17

### Minor Changes

- Add support for GraphQL 17 by [@andreisergiu98](https://github.com/andreisergiu98) in [#572](https://github.com/andreisergiu98/baeta/pull/572)

### Patch Changes

- Refactor app plugins so they make use of builder session by [@andreisergiu98](https://github.com/andreisergiu98) in [#610](https://github.com/andreisergiu98/baeta/pull/610)

- Scope auth store to plugin instance by [@andreisergiu98](https://github.com/andreisergiu98) in [#601](https://github.com/andreisergiu98/baeta/pull/601)

- Use plugin id for state key by [@andreisergiu98](https://github.com/andreisergiu98) in [#598](https://github.com/andreisergiu98/baeta/pull/598)

- Add support for custom transport for logs and improve tracing by [@andreisergiu98](https://github.com/andreisergiu98) in [#616](https://github.com/andreisergiu98/baeta/pull/616)
- Updated dependencies [[`c2b0d74`](https://github.com/andreisergiu98/baeta/commit/c2b0d746c3fa36fcf3bed8d434b08fd6f97323f8), [`fd14516`](https://github.com/andreisergiu98/baeta/commit/fd14516e9268835bfca58ba8ff7273c773640ffa), [`2299cd4`](https://github.com/andreisergiu98/baeta/commit/2299cd4e1d915c01072b58ae1c36caea1c0ca1b6), [`5fabeb4`](https://github.com/andreisergiu98/baeta/commit/5fabeb43959a57ac56354d9ae02a4387a1b35998), [`1a5be91`](https://github.com/andreisergiu98/baeta/commit/1a5be91e4181bd9ba0382d163b805e95305d6e53), [`75f3636`](https://github.com/andreisergiu98/baeta/commit/75f36365a8e4f9e48ed22ee783e0b15e124f6e51), [`7cd558c`](https://github.com/andreisergiu98/baeta/commit/7cd558c2a2c1111df0b6de663b6db50ad881bc88)]:
  - @baeta/core@2.0.0-next.17
  - @baeta/errors@2.0.0-next.17
  - @baeta/util-log@2.0.0-next.6

## 2.0.0-next.16

### Major Changes

- The auth package was renamed from `@baeta/extension-auth` to `@baeta/auth` and rewritten. The whole authorization model changed: by [@andreisergiu98](https://github.com/andreisergiu98) in [#290](https://github.com/andreisergiu98/baeta/pull/290)

  - Setup is now an **app plugin** (`createAuth(...)` returns `authAppPlugin`) instead of an extension registered via `createExtensions(...)`.
  - Scopes and grants are **generic type parameters** on `createAuth`, not a global `declare global { namespace AuthExtension { ... } }` augmentation.
  - Rules are built with a typed **`scope` accessor** and **`rule` combinators** (`rule.and` / `rule.or` / `rule.chain` / `rule.race`) instead of plain nested objects with `$or` / `$and` / `$granted` keys.
  - Rules are applied by chaining `.$use(auth(...))` on the field/type/module builder instead of the side-effecting `$auth(...)` / `$postAuth(...)` methods. `$postAuth` is now `authAfter`.
  - Grants now attach to the **result object's identity** (a `WeakMap`), with support for arrays and custom `target` functions, instead of being keyed by resolver path.
  - New per-request scope caching with an optional `cacheKeyMap` for non-serializable scope arguments.

  #### 1. Setup: extension -> app plugin

  Scopes and grants used to be declared by augmenting a global `AuthExtension` namespace and the extension was created with `authExtension(...)` then registered through `createExtensions(...)`.

  **v1:**

  ```typescript
  // src/extensions/auth-extension.ts
  import { authExtension } from "@baeta/extension-auth";
  import { UnauthenticatedError } from "@baeta/errors";
  import type { Context } from "../types/context.ts";

  declare global {
    export namespace AuthExtension {
      export interface Scopes {
        isPublic: boolean;
        isLoggedIn: boolean;
        hasAccess: "guest" | "user" | "admin";
      }
      export interface GrantsMap {
        readUserPhotos: boolean;
      }
    }
  }

  export const authExt = authExtension<Context>(
    async (ctx) => ({
      isPublic: true,
      isLoggedIn: async () => {
        if (ctx.userId == null) throw new UnauthenticatedError();
        return true;
      },
      hasAccess: (access: string) => ["guest", "user"].includes(access),
    }),
    {
      defaultScopes: {
        Query: { isLoggedIn: true },
        Mutation: { isLoggedIn: true },
        Subscription: { subscribe: { isLoggedIn: true } },
      },
    }
  );

  // src/extensions/index.ts
  import { createExtensions } from "@baeta/core";
  import { authExt } from "./auth-extension.ts";
  export default createExtensions(authExt);
  ```

  **v2:** scopes/grants are type parameters, and `createAuth` returns the building blocks directly. `defaultScopes` is now a callback that hands you the typed `scope` and `rule` builders, and the `Subscription` default is flat (no `subscribe` wrapper).

  ```typescript
  // src/lib/auth.ts
  import { createAuth } from "@baeta/auth";
  import { UnauthenticatedError } from "@baeta/errors";
  import type { Context } from "../types/context.ts";

  export type Scopes = {
    isPublic: boolean;
    isLoggedIn: boolean;
    hasAccess: "guest" | "user" | "admin";
  };
  export type Grants = "readUserPhotos";

  export const { auth, authAfter, authAppPlugin, rule, scope } = createAuth<
    Context,
    Scopes,
    Grants
  >(
    async (ctx) => ({
      isPublic: true,
      isLoggedIn: async () => {
        if (ctx.userId == null) throw new UnauthenticatedError();
        return true;
      },
      hasAccess: (access) => ["guest", "user"].includes(access),
    }),
    {
      defaultScopes: ({ scope }) => ({
        Query: scope.isLoggedIn,
        Mutation: scope.isLoggedIn,
        Subscription: scope.isLoggedIn,
      }),
    }
  );
  ```

  Register the returned `authAppPlugin` on the application (extensions are gone):

  ```typescript
  // v2 — src/app.ts
  import { createApplication } from "@baeta/core";
  import { authAppPlugin } from "./lib/auth.ts";
  import modules from "./modules/index.ts";

  const baeta = createApplication({
    modules,
    plugins: [authAppPlugin],
  });
  ```

  If a module calls `auth(...)` / `authAfter(...)` but `authAppPlugin` isn't registered, Baeta throws at schema build time.

  #### 2. Building rules: typed `scope` + `rule` instead of object literals

  Scope rules were plain objects keyed by scope name, with `$and` / `$or` / `$chain` / `$race` and `$granted` as special keys. They're now constructed with the typed `scope` accessor and `rule` combinators.

  - `scope.isLoggedIn` — boolean scope (read as a property)
  - `scope.hasAccess('admin')` — parameterized scope (called with its typed argument)
  - `scope.$granted('readUserPhotos')` — granted-permission check
  - `rule.and(...)` / `rule.or(...)` / `rule.chain(...)` / `rule.race(...)` — combinators (two or more rules each)

  #### 3. Applying a rule to a resolver: `$use(auth(...))` instead of `$auth(...)`

  v1 called the side-effecting `$auth` (pre-resolution) / `$postAuth` (post-resolution) methods. v2 chains `.$use(auth(...))` / `.$use(authAfter(...))` on the builder. `auth` and `authAfter` take the same `(rules, options?)` shape, where `options` still carries `grants` and `skipDefaults`.

  **v1:**

  ```typescript
  import { ForbiddenError } from "@baeta/errors";
  import { db } from "../../lib/db/prisma.ts";
  import { getUserModule } from "./typedef.ts";

  const { Query, Mutation } = getUserModule();

  Query.user.$auth(
    { $or: { isPublic: true, isLoggedIn: true } },
    { skipDefaults: true, grants: ["readUserPhotos"] }
  );

  // Admin-only
  Mutation.createUser.$auth({ hasAccess: "admin" });

  // Dynamic: return true / false / a scope object
  Mutation.updateUser.$auth(async (params) => {
    const user = await db.user.findFirst({ where: params.args.where });
    if (user && user.id === params.ctx.userId) return true;
    if (!user) throw new ForbiddenError();
    return { hasAccess: "admin" };
  });
  ```

  **v2:**

  ```typescript
  import { auth, rule, scope } from "../../lib/auth.ts";
  import { db } from "../../lib/db/prisma.ts";
  import { UserModule } from "./typedef.ts";

  const { Query, Mutation } = UserModule;

  const userQuery = Query.user
    .$use(
      auth(rule.or(scope.isPublic, scope.isLoggedIn), {
        skipDefaults: true,
        grants: ["readUserPhotos"],
      })
    )
    .resolve(({ args }) => db.user.findFirst({ where: args.where }));

  // Admin-only
  const createUser = Mutation.createUser
    .$use(auth(scope.hasAccess("admin")))
    .resolve(({ args }) => db.user.create({ data: args.data }));

  // Dynamic: return true / false / a ScopeRules value
  const updateUser = Mutation.updateUser
    .$use(
      auth(async ({ args, ctx }) => {
        const user = await db.user.findFirst({ where: args.where });
        if (user && user.id === ctx.userId) return true;
        return scope.hasAccess("admin");
      })
    )
    .resolve(/* ... */);
  ```

  `auth(...)` chains at the type level (`Type.$use(auth(...)).$fields({...})`) and module level (`Module.$use(auth(...)).$schema({...})`) too. For subscriptions, each `.$use(auth(...))` only protects the phase that follows it (subscribe vs resolve).

  Post-resolution checks move from `$postAuth` to `authAfter` (it cannot be used on mutations, since it runs after the resolver):

  ```typescript
  // v1
  Query.user.$postAuth((params, user) =>
    user.id === params.ctx.userId ? true : { hasAccess: "admin" }
  );

  // v2
  const userQuery = Query.user
    .$use(
      authAfter((params, user) =>
        user && user.id === params.ctx.userId ? true : scope.hasAccess("admin")
      )
    )
    .resolve(({ args }) => db.user.findFirst({ where: args.where }));
  ```

  #### 4. Grants

  Grants are attached the same way (via the `grants` option) and consumed via `$granted`, but the internal model changed: v1 keyed grants by the **resolver path**; v2 keys them by the **result object's identity** (a `WeakMap`). For array results the grant attaches to each element, and you can redirect a grant to a nested value with a `GrantConfig` `{ grant, target }`.

  **v1 (consume):**

  ```typescript
  User.photos.$auth({ $granted: "readUserPhotos" });
  ```

  **v2 (consume):**

  ```typescript
  const userPhotosResolver = User.photos
    .$use(auth(scope.$granted("readUserPhotos")))
    .resolve(({ source }) =>
      db.userPhoto.findMany({ where: { userId: source.id } })
    );
  ```

  Because grants now key off the result object, a child resolver only sees the grant when its `params.source` is the exact object the granting resolver returned. New in v2, you can target a nested object:

  ```typescript
  auth(scope.isLoggedIn, {
    grants: { grant: "readUserPhotos", target: (entry) => entry.user },
  });
  ```

  #### 5. Scope caching (new)

  Within a single request each scope-with-argument runs at most once; the cache is per-context. Serializable arguments (primitives, plain objects, arrays of those) are auto-keyed; anything else falls back to reference identity. Provide a `cacheKeyMap` to give non-serializable arguments (class instances, `Date`, etc.) a stable key:

  ```typescript
  createAuth<Context, Scopes, Grants>(loader, {
    cacheKeyMap: {
      canAccessProject: (project) => project.id,
    },
  });
  ```

  Error handling is unchanged in shape: `createAuth` still accepts an `errorResolver`, and `aggregateErrorResolver` / `ScopeErrorResolver` are still exported.

- Drop support for Node.js v23 and v25. Baeta now targets the active LTS releases — Node.js `^22.20.0`, `^24.0.0`, or `>=26.0.0`. by [@andreisergiu98](https://github.com/andreisergiu98) in [#290](https://github.com/andreisergiu98/baeta/pull/290)

### Patch Changes

- Updated dependencies [[`046dc5c`](https://github.com/andreisergiu98/baeta/commit/046dc5c29a8ec0f613b9430caa659c08d41a678c), [`046dc5c`](https://github.com/andreisergiu98/baeta/commit/046dc5c29a8ec0f613b9430caa659c08d41a678c), [`046dc5c`](https://github.com/andreisergiu98/baeta/commit/046dc5c29a8ec0f613b9430caa659c08d41a678c), [`046dc5c`](https://github.com/andreisergiu98/baeta/commit/046dc5c29a8ec0f613b9430caa659c08d41a678c)]:
  - @baeta/core@2.0.0-next.16
  - @baeta/errors@2.0.0-next.16
  - @baeta/util-log@2.0.0-next.5

## 1.0.11

### Patch Changes

- Updated dependencies [[`7f3d5ff`](https://github.com/andreisergiu98/baeta/commit/7f3d5ff7cd0871e2f017c86dd29ac7bc02647154)]:
  - @baeta/core@1.0.11

## 1.0.9

### Patch Changes

- [`583014f`](https://github.com/andreisergiu98/baeta/commit/583014f0bac810b25d9a8226bda2df4c9039f5e3) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - Update dependencies

- [#194](https://github.com/andreisergiu98/baeta/pull/194) [`b5b53d3`](https://github.com/andreisergiu98/baeta/commit/b5b53d35d950b2b18014b02d472c401ed4721334) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - Refactor extension-auth to accommodate tests

- Updated dependencies [[`583014f`](https://github.com/andreisergiu98/baeta/commit/583014f0bac810b25d9a8226bda2df4c9039f5e3), [`b5b53d3`](https://github.com/andreisergiu98/baeta/commit/b5b53d35d950b2b18014b02d472c401ed4721334)]:
  - @baeta/core@1.0.9
  - @baeta/errors@1.0.9
  - @baeta/util-log@1.0.1

## 1.0.8

### Patch Changes

- [#189](https://github.com/andreisergiu98/baeta/pull/189) [`d500378`](https://github.com/andreisergiu98/baeta/commit/d500378198e0a9c48298c4242913bca8ad348228) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - add jsdocs

- Updated dependencies [[`d500378`](https://github.com/andreisergiu98/baeta/commit/d500378198e0a9c48298c4242913bca8ad348228), [`1334c2a`](https://github.com/andreisergiu98/baeta/commit/1334c2a866676c88f0f3d380b22133d81c4e98bc)]:
  - @baeta/core@1.0.8
  - @baeta/errors@1.0.8
  - @baeta/util-log@1.0.0

## 1.0.5

### Patch Changes

- [`b59db50`](https://github.com/andreisergiu98/baeta/commit/b59db501a83275ab2d964933080e688a3a5d8820) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - add readme

- Updated dependencies [[`b59db50`](https://github.com/andreisergiu98/baeta/commit/b59db501a83275ab2d964933080e688a3a5d8820)]:
  - @baeta/core@0.1.5
  - @baeta/errors@0.1.4
  - @baeta/util-log@0.1.3

## 1.0.4

### Patch Changes

- [#180](https://github.com/andreisergiu98/baeta/pull/180) [`483c709`](https://github.com/andreisergiu98/baeta/commit/483c70932f815fd114732c00b74f9488d7924c72) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - Raise minimum required NodeJS version to 22.12.0. Drop CommonJS builds in favor of the require_esm feature from NodeJS 22.12.0 onwards.

- [`de6e89c`](https://github.com/andreisergiu98/baeta/commit/de6e89c1b592e280967c73a4137d24ee56ef1857) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - raise es target to 2024

- Updated dependencies [[`483c709`](https://github.com/andreisergiu98/baeta/commit/483c70932f815fd114732c00b74f9488d7924c72), [`de6e89c`](https://github.com/andreisergiu98/baeta/commit/de6e89c1b592e280967c73a4137d24ee56ef1857)]:
  - @baeta/core@0.1.4
  - @baeta/errors@0.1.3
  - @baeta/util-log@0.1.2

## 1.0.3

### Patch Changes

- [`c8dea0c`](https://github.com/andreisergiu98/baeta/commit/c8dea0c6a7824039cf4de13a8d2c0b1682ea3d02) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - maintain order of prepended middlewares

- Updated dependencies [[`c8dea0c`](https://github.com/andreisergiu98/baeta/commit/c8dea0c6a7824039cf4de13a8d2c0b1682ea3d02)]:
  - @baeta/core@0.1.3

## 1.0.2

### Patch Changes

- [`1dbd072`](https://github.com/andreisergiu98/baeta/commit/1dbd072c70f8d6faf469b49bd26b6bf45a9bf6ff) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix: return type when returning bool in auth function

- Updated dependencies [[`59bbb9c`](https://github.com/andreisergiu98/baeta/commit/59bbb9c4baaf716f27dc251fe7aeb0231e6c5321), [`d77cd8a`](https://github.com/andreisergiu98/baeta/commit/d77cd8a1810fdf72cfbbb08d05c207bbc893c822), [`cf9f094`](https://github.com/andreisergiu98/baeta/commit/cf9f09468f84d99b069eb0f55e1fc207e2a41dd8)]:
  - @baeta/core@0.1.2
  - @baeta/errors@0.1.2

## 1.0.1

### Patch Changes

- [#157](https://github.com/andreisergiu98/baeta/pull/157) [`b9638eb`](https://github.com/andreisergiu98/baeta/commit/b9638eb9fb713507efa9821b4f04cc7896a997b1) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - stricter linting, better type safety

- [`a3f0e5d`](https://github.com/andreisergiu98/baeta/commit/a3f0e5d03fc9ef21a87d3ec6bf264d0e9707636a) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix exports order in package.json

- [#161](https://github.com/andreisergiu98/baeta/pull/161) [`cca37dd`](https://github.com/andreisergiu98/baeta/commit/cca37dd7135a2852f1f6e287c46911306bdc8da0) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- Updated dependencies [[`594e47e`](https://github.com/andreisergiu98/baeta/commit/594e47e9ddb0ba7fdb975c48cd8df3af130b5c9e), [`b9638eb`](https://github.com/andreisergiu98/baeta/commit/b9638eb9fb713507efa9821b4f04cc7896a997b1), [`a3f0e5d`](https://github.com/andreisergiu98/baeta/commit/a3f0e5d03fc9ef21a87d3ec6bf264d0e9707636a), [`cca37dd`](https://github.com/andreisergiu98/baeta/commit/cca37dd7135a2852f1f6e287c46911306bdc8da0), [`44a7975`](https://github.com/andreisergiu98/baeta/commit/44a7975a65a1903d2e1aec27d55fed23f193187b), [`b6e87ce`](https://github.com/andreisergiu98/baeta/commit/b6e87ce347406164a9c0fca49172f1d5d4f50f74)]:
  - @baeta/core@0.1.1
  - @baeta/util-log@0.1.1
  - @baeta/errors@0.1.1

## 1.0.0

### Minor Changes

- [#156](https://github.com/andreisergiu98/baeta/pull/156) [`01f3c20`](https://github.com/andreisergiu98/baeta/commit/01f3c20365539fad6e8a8694c59a8e86c95784e8) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - raise engine requirement to node >= 22

### Patch Changes

- [#152](https://github.com/andreisergiu98/baeta/pull/152) [`d538c79`](https://github.com/andreisergiu98/baeta/commit/d538c7905e6ba96d9f294e2d528f9252e83acbe7) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update formatter

- [`4ee6550`](https://github.com/andreisergiu98/baeta/commit/4ee65501cbd7ca8b679b72d034d50c50dd5b2ca1) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - allow extensions to access module

- [#145](https://github.com/andreisergiu98/baeta/pull/145) [`08428d4`](https://github.com/andreisergiu98/baeta/commit/08428d4f03b79cab9c116ff7b3a3cf9a0b2620f2) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- Updated dependencies [[`01f3c20`](https://github.com/andreisergiu98/baeta/commit/01f3c20365539fad6e8a8694c59a8e86c95784e8), [`d538c79`](https://github.com/andreisergiu98/baeta/commit/d538c7905e6ba96d9f294e2d528f9252e83acbe7), [`4ee6550`](https://github.com/andreisergiu98/baeta/commit/4ee65501cbd7ca8b679b72d034d50c50dd5b2ca1), [`08428d4`](https://github.com/andreisergiu98/baeta/commit/08428d4f03b79cab9c116ff7b3a3cf9a0b2620f2)]:
  - @baeta/core@0.1.0
  - @baeta/errors@0.1.0
  - @baeta/util-log@0.1.0

## 0.1.6

### Patch Changes

- [`65a51d2`](https://github.com/andreisergiu98/baeta/commit/65a51d28fa1f5fde67c749b58911bb0522a756c8) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix auth for subscribe

- [#139](https://github.com/andreisergiu98/baeta/pull/139) [`00dbc8f`](https://github.com/andreisergiu98/baeta/commit/00dbc8f35839aaa6524a6c0125ff38a766e45be4) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- [#139](https://github.com/andreisergiu98/baeta/pull/139) [`00dbc8f`](https://github.com/andreisergiu98/baeta/commit/00dbc8f35839aaa6524a6c0125ff38a766e45be4) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update typescript

- Updated dependencies [[`00dbc8f`](https://github.com/andreisergiu98/baeta/commit/00dbc8f35839aaa6524a6c0125ff38a766e45be4), [`00dbc8f`](https://github.com/andreisergiu98/baeta/commit/00dbc8f35839aaa6524a6c0125ff38a766e45be4)]:
  - @baeta/core@0.0.36
  - @baeta/errors@0.0.7
  - @baeta/util-log@0.0.6

## 0.1.5

### Patch Changes

- Updated dependencies [[`325f623`](https://github.com/andreisergiu98/baeta/commit/325f623caa9aab2d6ae45258f214be1d7518396a)]:
  - @baeta/core@0.0.35

## 0.1.4

### Patch Changes

- Updated dependencies [[`7313d92`](https://github.com/andreisergiu98/baeta/commit/7313d92b06e164663e4c6164a79f7c1ba4762d7e)]:
  - @baeta/core@0.0.34

## 0.1.3

### Patch Changes

- [#128](https://github.com/andreisergiu98/baeta/pull/128) [`534917a`](https://github.com/andreisergiu98/baeta/commit/534917a18e7ed5d788a90a0335a5370d6af8f4a4) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- Updated dependencies [[`534917a`](https://github.com/andreisergiu98/baeta/commit/534917a18e7ed5d788a90a0335a5370d6af8f4a4)]:
  - @baeta/core@0.0.33
  - @baeta/errors@0.0.6
  - @baeta/util-log@0.0.5

## 0.1.2

### Patch Changes

- [#121](https://github.com/andreisergiu98/baeta/pull/121) [`ceae50d`](https://github.com/andreisergiu98/baeta/commit/ceae50d88e4e59b22c603637620f4fc6b28b2454) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - Update Node to v20

- Updated dependencies [[`ceae50d`](https://github.com/andreisergiu98/baeta/commit/ceae50d88e4e59b22c603637620f4fc6b28b2454), [`5ab9740`](https://github.com/andreisergiu98/baeta/commit/5ab97405bbdeac3d9baa59cfe9502cdbff101163), [`d94ee47`](https://github.com/andreisergiu98/baeta/commit/d94ee47bc485c541ff011290c4ac6ef0c145c83f)]:
  - @baeta/core@0.0.32
  - @baeta/errors@0.0.5
  - @baeta/util-log@0.0.4

## 0.1.1

### Patch Changes

- [#119](https://github.com/andreisergiu98/baeta/pull/119) [`643a2eb`](https://github.com/andreisergiu98/baeta/commit/643a2eb17c2789cd25361ddeede149a0e459e68a) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- Updated dependencies [[`643a2eb`](https://github.com/andreisergiu98/baeta/commit/643a2eb17c2789cd25361ddeede149a0e459e68a)]:
  - @baeta/core@0.0.31
  - @baeta/errors@0.0.4
  - @baeta/util-log@0.0.3

## 0.1.0

### Minor Changes

- [#112](https://github.com/andreisergiu98/baeta/pull/112) [`87493ed`](https://github.com/andreisergiu98/baeta/commit/87493edd2bfc9647407c3c4a05ea87b47f8f9a27) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - change default rule to $and for security reasons

## 0.0.7

### Patch Changes

- [#102](https://github.com/andreisergiu98/baeta/pull/102) [`c9e37fd`](https://github.com/andreisergiu98/baeta/commit/c9e37fd1d64588fd8eb63facd7eda08c0009470c) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- [#99](https://github.com/andreisergiu98/baeta/pull/99) [`4b88400`](https://github.com/andreisergiu98/baeta/commit/4b88400a314c341e5d75d161c83afa582cea16d3) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix: development env check to include stacktrace in errors

- [#101](https://github.com/andreisergiu98/baeta/pull/101) [`03d1353`](https://github.com/andreisergiu98/baeta/commit/03d1353bcedf211d3b7dcfbe38132e43422742b1) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix grant type being generic

- [#102](https://github.com/andreisergiu98/baeta/pull/102) [`c9e37fd`](https://github.com/andreisergiu98/baeta/commit/c9e37fd1d64588fd8eb63facd7eda08c0009470c) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies and builder

- [#106](https://github.com/andreisergiu98/baeta/pull/106) [`01788ab`](https://github.com/andreisergiu98/baeta/commit/01788ab04ff6956b2b50186af5bec8ed7ebbe76e) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - add compatibility with windows

- Updated dependencies [[`c9e37fd`](https://github.com/andreisergiu98/baeta/commit/c9e37fd1d64588fd8eb63facd7eda08c0009470c), [`4b88400`](https://github.com/andreisergiu98/baeta/commit/4b88400a314c341e5d75d161c83afa582cea16d3), [`c9e37fd`](https://github.com/andreisergiu98/baeta/commit/c9e37fd1d64588fd8eb63facd7eda08c0009470c), [`01788ab`](https://github.com/andreisergiu98/baeta/commit/01788ab04ff6956b2b50186af5bec8ed7ebbe76e)]:
  - @baeta/core@0.0.30
  - @baeta/errors@0.0.3
  - @baeta/util-log@0.0.2

## 0.0.6

### Patch Changes

- [#69](https://github.com/andreisergiu98/baeta/pull/69) [`3cdd9b3`](https://github.com/andreisergiu98/baeta/commit/3cdd9b30369d21179769a4b8d5f76e326ae6db37) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- [#98](https://github.com/andreisergiu98/baeta/pull/98) [`d2a0a63`](https://github.com/andreisergiu98/baeta/commit/d2a0a6380124fe49199a80bf2e3bed2ceddf8ba6) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix(extension-auth): fix default scopes for subscriptions and grant type

- [#91](https://github.com/andreisergiu98/baeta/pull/91) [`e0944f6`](https://github.com/andreisergiu98/baeta/commit/e0944f6320e6cf2f0a3d2c9f51edd282bdce0546) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- Updated dependencies [[`3cdd9b3`](https://github.com/andreisergiu98/baeta/commit/3cdd9b30369d21179769a4b8d5f76e326ae6db37), [`e0944f6`](https://github.com/andreisergiu98/baeta/commit/e0944f6320e6cf2f0a3d2c9f51edd282bdce0546)]:
  - @baeta/core@0.0.29
  - @baeta/errors@0.0.2

## 0.0.5

### Patch Changes

- Updated dependencies [[`a197f81`](https://github.com/andreisergiu98/baeta/commit/a197f8136b12010ec554123dbfa23574c2c2e0f3)]:
  - @baeta/core@0.0.28

## 0.0.4

### Patch Changes

- Updated dependencies [[`d88cca7`](https://github.com/andreisergiu98/baeta/commit/d88cca7c271ce99e6296396e2ada5e3a905f886a), [`d88cca7`](https://github.com/andreisergiu98/baeta/commit/d88cca7c271ce99e6296396e2ada5e3a905f886a), [`d88cca7`](https://github.com/andreisergiu98/baeta/commit/d88cca7c271ce99e6296396e2ada5e3a905f886a)]:
  - @baeta/core@0.0.27

## 0.0.3

### Patch Changes

- [#47](https://github.com/andreisergiu98/baeta/pull/47) [`eb7096d`](https://github.com/andreisergiu98/baeta/commit/eb7096d42a53b17bae0a8365eccb795e7ded02e9) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - update dependencies

- [#43](https://github.com/andreisergiu98/baeta/pull/43) [`670501b`](https://github.com/andreisergiu98/baeta/commit/670501b2b1cfb1126be3421293b8ccd597c6ffc2) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - bump dependencies

- Updated dependencies [[`670501b`](https://github.com/andreisergiu98/baeta/commit/670501b2b1cfb1126be3421293b8ccd597c6ffc2), [`eb7096d`](https://github.com/andreisergiu98/baeta/commit/eb7096d42a53b17bae0a8365eccb795e7ded02e9), [`670501b`](https://github.com/andreisergiu98/baeta/commit/670501b2b1cfb1126be3421293b8ccd597c6ffc2)]:
  - @baeta/core@0.0.26
  - @baeta/errors@0.0.1

## 0.0.2

### Patch Changes

- Updated dependencies [[`f122a1e`](https://github.com/andreisergiu98/baeta/commit/f122a1e2970d915ce3c24931d4309db26665c739)]:
  - @baeta/core@0.0.25
