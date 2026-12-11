# vite-plugin-sinwan

Vite plugin for [Sinwan](https://sinwanjs.com) — JSX transformation with template hoisting, reactive expression wrapping, and plugin-free Fast Refresh powered by `sinwan-compiler`.

## Install

```sh
bun add -d vite-plugin-sinwan
```

## Compiler updates

The plugin depends on `sinwan-compiler` `>=2.0.2 <3.0.0` and does not bundle it. A new 2.x compiler is picked up by `bun update sinwan-compiler`. Publish a new plugin when its own API changes, or when the compiler reaches 3.0. Plugin 1.x uses compiler 1.x.

## Usage

```ts
// vite.config.ts
import { defineConfig } from "vite";
import { sinwan } from "vite-plugin-sinwan";

export default defineConfig({
  plugins: [sinwan()],
});
```

## Options

```ts
sinwan({
  // Enable template hoisting (default: true)
  hoist: true,
  // Development compile: SW1xx lint rules (default: Vite mode !== "production")
  dev: true,
  // Emit explicit binding descriptors (default: false)
  explicitBindings: false,
  // Path to reactive-props metadata from `sinwan analyze`
  analyze: "./.sinwan/props.json",
  // Incremental cross-file analysis for dev/HMR
  cache: {
    root: process.cwd(),
    tsConfigPath: "./tsconfig.json",
    cachePath: "./.sinwan/cache.json",
    bunfigPath: "./bunfig.toml",
  },
  // Plugin-free Fast Refresh (default: true, dev server only)
  fastRefresh: true,
  // Library/publish builds: keep sinwan/* as Rollup externals
  peerExternal: false,
});
```

| Option             | Type                            | Default                      | Description                                           |
| ------------------ | ------------------------------- | ---------------------------- | ----------------------------------------------------- |
| `hoist`            | `boolean`                       | `true`                       | Hoist static DOM to module-level templates            |
| `dev`              | `boolean`                       | Vite `mode !== "production"` | Development compile: `SW1xx` lint rules (as Vite warnings) |
| `explicitBindings` | `boolean`                       | `false`                      | Emit compiler-driven binding descriptors              |
| `analyze`          | `string`                        | `undefined`                  | Path to reactive-props metadata from `sinwan analyze` |
| `cache`            | `boolean \| SinwanCacheOptions` | `true`                       | Incremental in-memory cross-file analysis (`false` to turn off); `false` for libraries |
| `fastRefresh`      | `boolean`                       | `true`                       | Inject per-component HMR boundaries (dev server only) |
| `peerExternal`     | `boolean`                       | `false`                      | Library builds: `sinwan/*` external (added to your own `external`), JSX against `sinwan` |

**Libraries: build with `cache: false`.** The cross-file analysis only sees the files it is given, not the apps that will render a library's exported components; narrowing those components from the library's own callers (or its tests) makes their props one-time reads in every app. With `cache: false` each file is compiled on its own and every prop of an exported component stays reactive. Apps keep the default `true`: since sinwan-compiler 2.0.2 the analysis scans the project before it narrows a prop.

Derived locals are on by default: an eligible reactive `const` derivation inside component setup becomes a getter, so it stays live. Pass `sinwan({ derivedLocals: false })` for the plugin 1.x output, where it is read once at mount. Pair with sinwan 2.7.0 or later, where a computed created in a component is disposed with it. `/* sinwan-snapshot */` preserves an intentional one-shot read. In development, the compiler diagnoses eligible JSX snapshots and setup `if` reads. Imported functions annotated with `/** @sinwan-pure */` JSDoc are also promoted; see the [`@sinwan-pure` JSDoc contract](../sinwan-compiler/docs/transform.md#sinwan-pure-jsdoc-contract) in the compiler docs.

## Images (`<Img>`): run Vite on Bun

`<Img>` (`sinwan/image`) is optimized by Bun's native `Bun.Image`, with no fallback library. Vite can use it when **Vite itself runs on Bun**:

```json
{
  "scripts": {
    "dev": "bunx --bun vite",
    "build": "bunx --bun vite build",
    "preview": "bunx --bun vite preview"
  }
}
```

On Bun, the plugin:

- **Build**: optimizes static `<Img>` sources and emits them as hashed assets (`assets/<name>-<hash>.webp`, following `base` and `assetsDir`). The compiled `srcset` points at them.
- **Dev**: serves optimized files from the cache at `/@sinwan-img/<hash>.<ext>` (immutable). Editing a source image re-optimizes it.
- **Runtime images**: in dev and in `vite preview`, mounts the on-demand handler for runtime sources (`<Img src={url} width={…} />`) at `/_sinwan/image`.

Unchanged images are never processed again (`.sinwan/images/`).

```ts
sinwan({
  images: {
    publicDir: "public",            // default: Vite's publicDir; src="/x.jpg"
    cacheDir: ".sinwan/images",
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    quality: 75,
    remotePatterns: [{ protocol: "https", hostname: "cdn.example.com" }],
    handlerPath: "/_sinwan/image",  // on-demand handler in dev and preview
  },
});
```

A static `vite build` output contains every build-time image. Runtime sources also need the handler in production, which a Bun server provides: `createImageHandler` from `sinwan-compiler/image` as a `Bun.serve` route.

Plain `vite` on Node cannot run `Bun.Image`. An `<Img>` with a build-time (static) source then fails with `BunOnlyImageError`, which names the file and asks you to start Vite with `bunx --bun vite`; runtime sources and CDN `loader`s work.

## Analyzer CLI

```sh
npx vite-plugin-sinwan analyze [root] [outFile]   # or bunx; same as sinwan-compiler analyze
```

The binary is named `vite-plugin-sinwan` and runs on Node or Bun; the `sinwan` command belongs to sinwan-compiler.

## How it works

- Runs with `enforce: "pre"` so it executes before any other transform
- Static DOM elements are hoisted to module-level template objects
- Dynamic expressions are wrapped in zero-arity functions for fine-grained reactivity
- Component calls (capitalised tags) are left for the runtime
- Fast Refresh injects per-component HMR boundaries in `vite serve` — no extra plugin needed

## License

MIT © Mohammed Ben Cheikh
