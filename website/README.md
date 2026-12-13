# Website

The Baeta documentation site, built with [Docusaurus 3](https://docusaurus.io/). Run the commands below from the repository root.

### Installation

```
$ pnpm install
```

### Local Development

```
$ pnpm docs:dev
```

This command starts a local development server at http://localhost:3000. Most changes are reflected live without having to restart the server.

### API Reference

```
$ pnpm docs:generate
```

This command regenerates `docs/api` from the packages' TSDoc using TypeDoc.

### Build

```
$ pnpm docs:build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

### Deployment

The `Build website` workflow builds the site and publishes it to GitHub Pages on every push to `main` that touches `website/**` or `pnpm-lock.yaml`. It can also be run manually.
