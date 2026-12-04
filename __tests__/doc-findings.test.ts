/**
 * Regressions for the issues found while writing the agent docs
 * (sinwan-agent/vite-plugin-sinwan/plugin-doc-findings.md).
 */
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { sinwan, withSinwanExternal, type ExternalOption } from "../src/index";

const ROOT = join(import.meta.dir, "..");

function libraryProject(withTsconfig: boolean): string {
  const root = mkdtempSync(join(tmpdir(), "vite-plugin-findings-"));
  mkdirSync(join(root, "src"));
  if (withTsconfig) {
    writeFileSync(join(root, "tsconfig.json"), JSON.stringify({ compilerOptions: { jsx: "react-jsx", jsxImportSource: "sinwan" } }));
  }
  writeFileSync(
    join(root, "src/Card.tsx"),
    `import pad from "left-pad";
import { signal } from "sinwan/reactivity";
function Badge(props: { label: string }) { return <b>{props.label}</b>; }
export function Card() { const n = signal(0); return <section><Badge label={pad(String(n.value), 2)} /><button onclick={() => n.value++}>+</button></section>; }`,
  );
  return root;
}

async function libraryImports(root: string, buildOptions: Record<string, unknown>): Promise<Set<string>> {
  const out = await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [sinwan({ peerExternal: true, cache: false })],
    build: { write: false, lib: { entry: "src/Card.tsx", formats: ["es"], fileName: "card" }, ...buildOptions },
  });
  const chunk = (Array.isArray(out) ? out : "output" in out ? [out] : [])[0]!.output[0];
  return new Set([...chunk.code.matchAll(/from\s*"([^"]+)"/g)].map((m) => m[1]!));
}

describe("1. library builds compile JSX against sinwan without a tsconfig", () => {
  it("emits sinwan/jsx-runtime, not react/jsx-runtime", async () => {
    const imports = await libraryImports(libraryProject(false), { rollupOptions: { external: ["left-pad"] } });
    // jsx-runtime or jsx-dev-runtime, by NODE_ENV
    expect([...imports].some((id) => /^sinwan\/jsx(-dev)?-runtime$/.test(id))).toBe(true);
    expect([...imports].some((id) => id.startsWith("react"))).toBe(false);
  });
});

describe("2. peerExternal keeps the user's own external", () => {
  const forms: [string, Record<string, unknown>][] = [
    ["array", { rollupOptions: { external: ["left-pad"] } }],
    ["function", { rollupOptions: { external: (id: string) => id === "left-pad" } }],
    ["RegExp", { rollupOptions: { external: /^left-pad$/ } }],
    ["string", { rollupOptions: { external: "left-pad" } }],
    ["rolldownOptions function", { rolldownOptions: { external: (id: string) => id === "left-pad" } }],
  ];
  for (const [name, options] of forms) {
    it(`${name}: left-pad and sinwan stay external`, async () => {
      const imports = await libraryImports(libraryProject(true), options);
      expect(imports.has("left-pad")).toBe(true);
      expect(imports.has("sinwan/reactivity")).toBe(true);
      expect(imports.has("sinwan/renderer/web")).toBe(true);
    });
  }

  it("withSinwanExternal combines every form", () => {
    const isExternal = (external: ExternalOption, id: string): boolean => {
      if (typeof external === "function") return Boolean(external(id, undefined, false));
      const list = Array.isArray(external) ? external : [external];
      return list.some((entry) => (typeof entry === "string" ? entry === id : entry.test(id)));
    };
    for (const user of [undefined, "a", /^a$/, ["a"], (id: string) => id === "a"]) {
      const combined = withSinwanExternal(user);
      expect(isExternal(combined, "sinwan")).toBe(true);
      expect(isExternal(combined, "sinwan/component")).toBe(true);
      expect(isExternal(combined, "sinwanx")).toBe(false);
      expect(isExternal(combined, "a")).toBe(user !== undefined);
    }
  });

  it("updates both option objects when the user set both", () => {
    const config = { build: { rollupOptions: { external: ["a"] as ExternalOption }, rolldownOptions: { external: ["b"] as ExternalOption } } };
    expect(sinwan({ peerExternal: true }).config(config)).toEqual({ oxc: { jsx: { importSource: "sinwan" } } });
    expect(config.build.rollupOptions.external).toEqual([/^sinwan(\/|$)/, "a"]);
    expect(config.build.rolldownOptions.external).toEqual([/^sinwan(\/|$)/, "b"]);
  });
});

describe("3. option docs", () => {
  it("type comments and README state the real defaults", () => {
    const source = readFileSync(join(ROOT, "src/index.ts"), "utf8");
    expect(source).toContain("binding descriptors (default: false)");
    expect(source).not.toContain("Warn when template hoisting is skipped");
    const readme = readFileSync(join(ROOT, "README.md"), "utf8");
    expect(readme).toMatch(/\| `cache`\s+\| `boolean \\\| SinwanCacheOptions` \| `true`/);
  });
});

describe("4. the binary is named after the package and runs on Node", () => {
  it("declares vite-plugin-sinwan, not sinwan", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
    expect(pkg.bin).toEqual({ "vite-plugin-sinwan": "./dist/cli.js" });
    expect(readFileSync(join(ROOT, "src/cli.ts"), "utf8").startsWith("#!/usr/bin/env node\n")).toBe(true);
  });
});

describe("5. no any in the plugin source", () => {
  it("has no explicit any", () => {
    const files = ["src/index.ts", "src/images.ts", "src/cli.ts", ...readdirSync(join(ROOT, "src/compiler")).map((f) => `src/compiler/${f}`)];
    for (const file of files) {
      expect(readFileSync(join(ROOT, file), "utf8")).not.toMatch(/:\s*any\b|\bas any\b|<any>/);
    }
  });
});
