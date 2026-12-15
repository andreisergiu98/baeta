# create-baeta

## 2.0.0-next.19

### Patch Changes

- Scaffolded `start` scripts quote `--run` with double quotes, so they work with npm and pnpm on Windows. by [@andreisergiu98](https://github.com/andreisergiu98) in [#686](https://github.com/andreisergiu98/baeta/pull/686)
  Pressing Ctrl+C at the runtime or package manager prompt now exits instead of falling back to node and npm.

- Support `createApplication({ sources })`: `inputValidationAppPlugin` reads field arguments from the application's schema document, and the `create-baeta` templates pass the generated sources. by [@andreisergiu98](https://github.com/andreisergiu98) in [#682](https://github.com/andreisergiu98/baeta/pull/682)

- Replace yargs with citty by [@andreisergiu98](https://github.com/andreisergiu98) in [#721](https://github.com/andreisergiu98/baeta/pull/721)

## 2.0.0-next.18

### Patch Changes

- fix(deps): update all non-major dependencies by [@baeta-bot](https://github.com/apps/baeta-bot) in [#645](https://github.com/andreisergiu98/baeta/pull/645)

## 2.0.0-next.17

### Patch Changes

- Refactor create-baeta logger and drop unnecessary dependencies by [@andreisergiu98](https://github.com/andreisergiu98) in [#588](https://github.com/andreisergiu98/baeta/pull/588)

- Add support for custom transport for logs and improve tracing by [@andreisergiu98](https://github.com/andreisergiu98) in [#616](https://github.com/andreisergiu98/baeta/pull/616)

## 2.0.0-next.16

### Major Changes

- `create baeta` (still offering the `yoga` and `apollo` templates with Node/Bun/Deno runtime selection) now scaffolds a v2 project end to end. by [@andreisergiu98](https://github.com/andreisergiu98) in [#290](https://github.com/andreisergiu98/baeta/pull/290)

- Drop support for Node.js v23 and v25. Baeta now targets the active LTS releases — Node.js `^22.20.0`, `^24.0.0`, or `>=26.0.0`. by [@andreisergiu98](https://github.com/andreisergiu98) in [#290](https://github.com/andreisergiu98/baeta/pull/290)

## 1.0.11

### Patch Changes

- [`d3b6040`](https://github.com/andreisergiu98/baeta/commit/d3b6040c0fe3b88297791fc68fe5904431b8739c) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - Add static .gitignore template

## 1.0.9

### Patch Changes

- [`583014f`](https://github.com/andreisergiu98/baeta/commit/583014f0bac810b25d9a8226bda2df4c9039f5e3) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - Update dependencies

## 1.0.8

### Patch Changes

- [#189](https://github.com/andreisergiu98/baeta/pull/189) [`d500378`](https://github.com/andreisergiu98/baeta/commit/d500378198e0a9c48298c4242913bca8ad348228) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - add jsdocs

- [#165](https://github.com/andreisergiu98/baeta/pull/165) [`1334c2a`](https://github.com/andreisergiu98/baeta/commit/1334c2a866676c88f0f3d380b22133d81c4e98bc) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - mark as stable

## 0.0.4

### Patch Changes

- [`770fef4`](https://github.com/andreisergiu98/baeta/commit/770fef4974fd8926886162424f326c4cda2ad21b) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix package entrypoint

## 0.0.3

### Patch Changes

- [`bcbfb49`](https://github.com/andreisergiu98/baeta/commit/bcbfb49b16daf5d6f195ba273f52b1aa89602c1c) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - fix yoga entrypoint for bun and deno

## 0.0.2

### Patch Changes

- [#184](https://github.com/andreisergiu98/baeta/pull/184) [`bf2d1a3`](https://github.com/andreisergiu98/baeta/commit/bf2d1a326235e5f34e723a5acc81cd7b974b913b) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - add runtime selector

## 0.0.1

### Patch Changes

- [#182](https://github.com/andreisergiu98/baeta/pull/182) [`9a0f100`](https://github.com/andreisergiu98/baeta/commit/9a0f1003a9579406809c80e6fe123e54fb86e5ac) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - add create baeta package
