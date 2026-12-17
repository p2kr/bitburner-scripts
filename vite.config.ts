/* eslint-env node */
import { defineConfig } from "viteburner";
import { resolve } from "path";
import { build } from "esbuild";
import type { Plugin } from "vite";

const VENDOR_PACKAGES = ["ascii-table3", "pretty-ms"];

function autoVendorPlugin(packages: string[]): Plugin {
  return {
    name: "viteburner-auto-vendor",
    async buildStart() {
      await Promise.all(
        packages.map((pkg) =>
          build({
            entryPoints: [pkg],
            bundle: true,
            format: "esm",
            platform: "browser",
            outfile: resolve(__dirname, "src", "vendor", `${pkg}.js`),
          }),
        ),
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
