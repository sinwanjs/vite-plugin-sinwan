# Changelog

All notable changes to **vite-plugin-sinwan** are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com) and vite-plugin-sinwan adheres to [Semantic Versioning](https://semver.org).

## [2.0.1] — sinwan-compiler 2.0.2 or later

### Fixed

- **`sinwan-compiler` range is `>=2.0.2 <3.0.0`** (was `>=2.0.0 <3.0.0`). Compilers before 2.0.2 narrowed a component's props from the callers the cache had seen so far, so a caller loaded later that passed a reactive value was ignored and the prop was read once (in sinflow's playground every edge stayed where it was drawn while its nodes moved); a component rendered only through a map or `<Dynamic>` passed its props on to children as static; and SW110 missed destructured snapshots. 2.0.2 scans the project before narrowing.

### Docs

- **Libraries should build with `cache: false`**: the cross-file analysis only sees the library's own files, not the apps that render its exported components. README and `agents/llms.index.txt`.

## [2.0.0] — sinwan-compiler 2.0: derived locals by default

vite-plugin-sinwan 2.0.0 needs **sinwan-compiler 2.x** (installed as its dependency) and is meant for **sinwan >= 2.7.0**.

### Breaking

- **`sinwan-compiler` range is `>=2.0.0 <3.0.0`** (was `>=1.5.1 <2.0.0`).
- **`derivedLocals` defaults to `true`.** The plugin forwards the option as given, and compiler 2.0 treats a missing value as `true`: a component-body `const` that reads reactive state (`const open = state.value > 0`) becomes a getter and stays live instead of being read once at mount, in dev and in builds. Pass `sinwan({ derivedLocals: false })` for the 1.x output, or put `/* sinwan-snapshot */` before one declaration that must stay a one-time read. With `dev`, SW110 is reported only with `derivedLocals: false`; SW111 is reported by default.

## [1.3.0] — Library builds; agent docs; the binary is named `vite-plugin-sinwan`

### Added

- **Agent docs** in `agents/` (shipped in the package; `files` now lists `dist` and `agents`): one `llms.<file>.txt` per source file plus a rules-first `agents/llms.txt`, every example run and type-checked. Each `dist/*.d.ts` names its doc in its first line. `bun run check:agents` (also in CI and `prepublishOnly`) fails when a source file has no doc or a doc misses an export.
- `withSinwanExternal(external)` and the `ExternalOption` type: your `external` (any form) plus `sinwan`/`sinwan/*`.

### Changed

- **The binary is `vite-plugin-sinwan`, not `sinwan`, and runs on Node** (`#!/usr/bin/env node`; it needed Bun). sinwan-compiler, bun-plugin-sinwan and vite-plugin-sinwan all installed a `sinwan` binary, so installing two of them made the package manager warn or keep one link. Use `npx vite-plugin-sinwan analyze` (or `bunx`); `sinwan analyze` is sinwan-compiler's.

### Fixed

- **Library builds (`peerExternal: true`) without `"jsxImportSource": "sinwan"` in tsconfig imported `react/jsx-runtime`** and failed to resolve it: Oxc's JSX import source was set for apps only. It is now set for libraries too.
- **`peerExternal` replaced your own `build.rollupOptions.external`** when it was a function or a RegExp (Vite merges only arrays), and was ignored when you set `build.rolldownOptions` (Vite 8 reads that first). The plugin now adds the Sinwan external in place to each options object you set, keeping yours in any form.
- **Option docs**: the `explicitBindings` type comment said "default: true" (it is `false`); `dev` was described as "warn when template hoisting is skipped" (it runs every `SW1xx` rule); the README listed `cache` as default `false` (it is `true`) and said any `<Img>` fails on Node (only static sources do).
- No `any` in the plugin source (`configResolved` and `transform` are typed).

## [1.2.1] — Runtime `<Img>` on Vite on Node

Needs sinwan-compiler 1.5.1 (the dependency range is now `>=1.5.1 <2.0.0`).

### Fixed

- **Any `<Img>` was refused when Vite ran on Node**, including runtime sources (`src={url}`) and CDN `loader`s, which need no build step and no `Bun.Image`: importing `sinwan/image` itself threw. Only build-time (static) sources are refused now, with the `bunx --bun vite` hint; `sinwan/image` resolves normally. The on-demand handler is still mounted only on Bun.

## [1.2.0] — Compiler diagnostics

### Added

- **Compiler diagnostics through Vite** (sinwan-compiler 1.4): JSX that compiles but misbehaves (`SW101` zero-argument function props, `SW102` a new object in `Show`/`Match`/`Key` `when`, `SW103` `value={undefined}`, plus the existing hoisting, derived-local and style warnings) is reported with `this.warn`, with the file and location, so Vite shows it like its own warnings. The lint rules run only with `dev`; files under `node_modules` are skipped.
- **`onDiagnostic` option**: receives each diagnostic instead of reporting it.

### Changed

- Requires `sinwan-compiler` `>=1.4.0 <2.0.0`.

## [1.1.0] — `<Img>` on Vite running on Bun

### Added

- **`<Img>` (`sinwan/image`) with Vite on Bun** (`bunx --bun vite`, `bunx --bun vite build`). When Vite runs on Bun, the plugin compiles `<Img>` with `images: { host: "bun" }` and uses `sinwan-compiler/image` (Bun's native `Bun.Image`).
  - **Build**: `?sinwan-img=` imports load as image modules, and their optimized files are emitted with `this.emitFile`, so Vite hashes them and applies `base` and `assetsDir`.
  - **Dev**: optimized files are served from the content-addressed cache at `<base>@sinwan-img/<hash>.<ext>` (immutable). They do not go through Vite's static server, which does not reliably serve the `.sinwan/` dot directory. Source images are watched.
  - **Runtime images**: the dev server and `vite preview` mount `createImageHandler` at `images.handlerPath` (default `/_sinwan/image`) through a connect-to-fetch adapter.
  - **`images` option**: `publicDir` (default: Vite's), `cacheDir`, sizes, quality, `remotePatterns` and `handlerPath`.
- **Vite on Node**: `<Img>` usages and `sinwan/image` / `?sinwan-img=` imports throw `BunOnlyImageError` with a `bunx --bun vite` hint. There is no fallback encoder.

### Fixed

- `enforce` is typed as `"pre"` (it was widened to `string`), so `const plugin: Plugin = sinwan()` type-checks.

### Changed

- **`sinwan-compiler` dependency**: `>=1.3.0 <2.0.0`.

## [1.0.1] — Vite dependency scan

### Fixed

- **Dependency scan in JavaScript apps**: Vite's dependency scan ignores `oxc.jsx.importSource` and `jsconfig.json`, so every clean `vite` start in a `.jsx` app failed with `Failed to run dependency scan … react/jsx-dev-runtime` and skipped pre-bundling. The plugin now sets the Sinwan JSX import source for both Oxc and `optimizeDeps.rolldownOptions` (Vite 8).
- **Full reload on the first dev visit**: compiled templates import `sinwan/renderer/web`, which the scan never sees, so Vite found it on the first request and reloaded the page. The plugin now adds it to `optimizeDeps.include`.

Library builds (`peerExternal: true`) are unchanged.

## [1.0.0] — Compiler 1.0

vite-plugin-sinwan 1.0.0 requires **sinwan-compiler 1.0.0**. The plugin still calls `transformJSX` and does not bundle the compiler. Generated code follows the 1.0 compiler: hoist helpers import `sinwan/renderer/web`, and `createStore` / `createMutable` are recognized from `sinway`.

### Changed

- **`sinwan-compiler` dependency**: `>=1.0.0 <2.0.0`. The previous range stopped before 1.0.0.

## [0.2.8] — @sinwan-pure Resolver Forwarding

vite-plugin-sinwan 0.2.8 forwards the analyzer cache `resolve` callback to the compiler as `resolveImport`, enabling `@sinwan-pure` JSDoc annotation scanning across all import types (relative, bare specifiers, scoped packages, subpaths). Pair with **sinwan-compiler 0.4.0**.

### Added

- **`resolveImport` forwarding (`src/index.ts`)**: When the analyzer cache is enabled (`cache: true`, the default), the plugin forwards `cache.resolve` to the compiler as the `resolveImport` option. This allows the compiler to resolve imports using the plugin's module resolver, which handles workspace packages, tsconfig paths, and Vite module resolution. The compiler uses this resolver to find `@sinwan-pure`-annotated source files for purity scanning.

### Internal

- Documentation updated in `README.md` — references the `@sinwan-pure` JSDoc contract in `sinwan-compiler/docs/transform.md`.
- `bun run build` clean.

---

## [0.2.7] — Derived Locals

vite-plugin-sinwan 0.2.7 forwards the `derivedLocals` option to the compiler. Pair with **sinwan-compiler 0.3.2**.

### Added

- **`derivedLocals` option**: When `true`, the compiler promotes eligible derived `const` initializers to zero-arity getters.
