/* eslint-env node */
// @ts-expect-error Type Issues
import { defineConfig } from "viteburner";
import { resolve } from "path";
// @ts-expect-error Type Issues
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "fs";
// @ts-expect-error Type Issues
import type { Plugin } from "vite";

const VENDOR_PACKAGES = ["ascii-table3", "pretty-ms"];

function generateVendorDts(pkg: string, outDir: string) {
  // Check the package's own type entry if possible, otherwise fall back to checking
  // whether the esbuild output contains a named `as default` ESM export.
  const bundlePath = resolve(outDir, `${pkg}.js`);
  const dtsPath = resolve(outDir, `${pkg}.d.ts`);
  const bundle = readFileSync(bundlePath, "utf8");

  // Pure ESM default exports (like pretty-ms) have `as default` or `export default function`
  // CJS-wrapped bundles (like ascii-table3) have `export default require_`
  const isCjsWrapper = /export default require_/.test(bundle);

  const dts = isCjsWrapper
    ? `export * from "${pkg}";\n`
    : `export * from "${pkg}";\nexport { default } from "${pkg}";\n`;

  writeFileSync(dtsPath, dts);
}

function autoVendorPlugin(packages: string[]): Plugin {
  return {
    name: "viteburner-auto-vendor",
    async buildStart() {
      const vendorDir = resolve(__dirname, "src", "vendor");

      await Promise.all(
        packages.map(async (pkg) => {
          await build({
            entryPoints: [pkg],
            bundle: true,
            format: "esm",
            platform: "browser",
            outfile: resolve(vendorDir, `${pkg}.js`),
          });

          generateVendorDts(pkg, vendorDir);
        }),
      );
    },
  };
}

export default defineConfig({
  plugins: [autoVendorPlugin(VENDOR_PACKAGES)],
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
      "/src": resolve(__dirname, "src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    minify: false,
  },
  viteburner: {
    watch: [{ pattern: "src/**/*.{js,ts,jsx,tsx}", transform: true }, { pattern: "src/**/*.{script,txt}" }],
    sourcemap: "inline",
  },
});
