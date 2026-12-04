import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, lazyPlugins } from "vite-plus";
import solid from "@solidjs/vite-plugin";
import { selectorStylesPlugin } from "./scripts/compile-selector-styles.ts";
import stylex from "@stylexjs/unplugin/vite";
import type { Plugin } from "vite-plus";
import { lazyAssets, stampSw } from "./scripts/sw-stamp.ts";
import { compileWorker, workerSource } from "./scripts/compile-worker.ts";
import { apiClient } from "./scripts/api-client.ts";

// Every .tsx file is Solid 2. Solid packages ship JSX under their "solid" export condition
// (@solidjs/router's dist/index.jsx), for the app's Solid compiler: those are Solid too.
const SOLID_FILES = [/\.tsx$/, /[\\/]node_modules[\\/].*\.jsx$/];

// In tests the Solid plugin adds the "browser" resolve condition to every environment, and Vitest
// starts its Node workers with the same conditions. Solid itself is inlined through Vite (its DOM
// build, from the client conditions), so Node only needs its own: without this, packages Node loads
// directly pick their browser files (Babel's `#config/files`, used by compile-selector-styles.ts).
const nodeConditionsInTests: Plugin = {
  name: "opengym-node-conditions-in-tests",
  enforce: "post",
  apply: (_config, env) => env.mode === "test",
  configEnvironment(name, config) {
    if (name === "client" || !config.resolve?.conditions) return;
    config.resolve.conditions = config.resolve.conditions.filter((c) => c !== "browser");
  },
};

const backend = process.env.API_TARGET || "http://127.0.0.1:3000";
// The API refuses a state-changing request that a browser sent from anywhere other than its own
// ORIGIN (the CSRF guard in api/server.js). The dev server is on a different port, so the page's
// real Origin is not ORIGIN — modern browsers get through on Sec-Fetch-Site: same-origin, and
// presenting the expected Origin here covers the ones that don't send it. Match your .env if you
// changed ORIGIN: API_ORIGIN=https://gym.example.com npm run dev
const apiOrigin = process.env.API_ORIGIN || "http://localhost:8080";
// Exercise media: served straight from catalogue/media in dev (see catalogueMedia below), or
// proxied to a server of your choice with MEDIA_TARGET.
const media = process.env.MEDIA_TARGET;
const catalogueMedia: Plugin = {
  name: "opengym-catalogue-media",
  configureServer(server) {
    if (media) return;
    const dirs: Record<string, [dir: string, ext: string]> = {
      "/exercise-media/still/": ["still", ".webp"],
      "/exercise-media/clip/": ["clip", ".mp4"],
    };
    const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../catalogue/media");
    server.middlewares.use((req, res, next) => {
      const url = req.url ?? "";
      const prefix = Object.keys(dirs).find((p) => url.startsWith(p));
      if (!prefix) return next();
      const [dir, ext] = dirs[prefix]!;
      const name = decodeURIComponent(url.slice(prefix.length).split("?")[0] ?? "");
      const file = join(root, dir, name);
      if (!/^\d{4,5}\.(webp|mp4)$/.test(name) || !name.endsWith(ext) || !existsSync(file)) {
        res.statusCode = 404;
        return res.end();
      }
      res.setHeader("Content-Type", ext === ".mp4" ? "video/mp4" : "image/webp");
      res.end(readFileSync(file));
    });
  },
};

// Optional web analytics (Umami). Injected only when BOTH vars are set at build time,
// so a plain `npm run build` — and every self-hosted install — stays telemetry-free.
// Set for the public instance: VITE_UMAMI_SRC=https://stats.example/script.js VITE_UMAMI_ID=<uuid>
const umamiSrc = process.env.VITE_UMAMI_SRC;
const umamiId = process.env.VITE_UMAMI_ID;

const umami: Plugin = {
  name: "opengym-umami",
  transformIndexHtml() {
    if (!umamiSrc || !umamiId) return;
    return [
      {
        tag: "script",
        attrs: { defer: true, src: umamiSrc, "data-website-id": umamiId },
        injectTo: "head",
      },
    ];
  },
};

// The service worker's cache is named after the build (src/sw.ts carries a `__BUILD__`
// placeholder): a deploy is then a new worker with its own cache, and the previous build's
// shell and chunks are dropped on activate instead of piling up under one fixed name. The
// stamp is a hash of the built index.html — it changes exactly when the bundle does.
// The directory is the one this build wrote to (`--outDir` included), not a fixed ./dist/: a
// build into a private outDir left `__BUILD__` unstamped in its sw.js.
// The worker also gets the build's code that loads on demand (`__LAZY__`, scripts/sw-stamp.ts),
// so it is there offline before the page has ever needed it.
let outDir = fileURLToPath(new URL("./dist/", import.meta.url));
let lazy: string[] = [];
const swStamp: Plugin = {
  name: "opengym-sw-stamp",
  async configureServer(server) {
    const source = await compileWorker();
    server.middlewares.use("/sw.js", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.end(source);
    });
  },
  configResolved(config) {
    outDir = resolve(config.root, config.build.outDir);
  },
  generateBundle(_, bundle) {
    lazy = lazyAssets(bundle);
  },
  async writeBundle() {
    const html = join(outDir, "index.html"),
      sw = join(outDir, "sw.js");
    if (!existsSync(html)) return;
    const stamp = createHash("sha256").update(readFileSync(html)).digest("hex").slice(0, 10);
    writeFileSync(sw, await compileWorker(stampSw(workerSource(), { stamp, lazy })));
  },
};

// The version people are asked for in #install-help and on every bug report. Read from
// package.json so it cannot drift from the release it was built in, and inlined at build
// time so no runtime fetch is involved.
//
// APP_BUILD, when the build sets it, is appended as "1.3.8+<build>". A packaged build carries a
// version its package.json cannot know — every image built between two releases reports the same
// number, so the one question a bug report turns on, "which build were you running?", had no
// answer from inside the app. Unset (the ordinary case, and every upstream build) it changes
// nothing: the string is exactly package.json's version.
const pkgVersion = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
).version;
const appVersion = process.env.APP_BUILD ? `${pkgVersion}+${process.env.APP_BUILD}` : pkgVersion;

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  // lazyPlugins: `vp check`/`vp lint`/`vp fmt` read this config without running the plugins.
  plugins: lazyPlugins(() => [
    apiClient(),
    selectorStylesPlugin(),
    stylex({
      runtimeInjection: false,
      // Keep the atomic styles unlayered so they can compose with selector styles.
      useCSSLayers: false,
      cssInjectionTarget: (fileName: string) => /(?:^|\/)index-[^/]+\.css$/.test(fileName),
    }),
    nodeConditionsInTests,
    solid({ include: SOLID_FILES }),
    umami,
    swStamp,
    catalogueMedia,
  ]),
  base: "./",
  server: {
    // Frontend Coach code also imports modules from ../api/coach/core.
    fs: { allow: [".."] },
    proxy: {
      "/api": { target: backend, changeOrigin: true, headers: { Origin: apiOrigin } },
      ...(media
        ? {
            "/exercise-media": { target: media, changeOrigin: true },
          }
        : {}),
    },
  },
  // Keep Safari 15.5 support. The bundle syntax test checks constructs the transpiler cannot lower.
  build: {
    chunkSizeWarningLimit: 1500,
    target: ["safari15", "chrome100", "firefox100", "edge100"],
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Group the entry's static dependencies while retaining a separately cached catalogue.
          // Dynamic routes and sheet content keep their lazy entry points.
          groups: [
            { name: 'exercises', tags: ['$initial'], test: /[\\/]exercises-data\.ts$/ },
            { name: 'startup', tags: ['$initial'] },
          ],
        },
      },
    },
  },
  // Gives happy-dom tests a working localStorage on Node 24+ (#733).
  test: {
    setupFiles: ["./src/test-setup.ts", "./src/solid/happy-dom-fixes.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
  },
  fmt: {
    ignorePatterns: ["dist/**", "**/*.{js,jsx,mjs,cjs,json,css,md,html}"],
    singleQuote: true,
    semi: false,
    printWidth: 120,
  },
  lint: {
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: [
      "dist/**",
      "coverage/**",
      "src/lib/exercises-data.ts",
      "src/instr/**",
      "src/exercise-desc/**",
    ],
    // Standalone JavaScript scripts keep their existing lint settings.
    overrides: [
      {
        files: ["**/*.{js,jsx,mjs,cjs}"],
        rules: {
          "typescript/no-floating-promises": "off",
          "typescript/require-array-sort-compare": "off",
          "typescript/unbound-method": "off",
          "typescript/await-thenable": "off",
          "typescript/no-misused-spread": "off",
          "typescript/restrict-template-expressions": "off",
          "typescript/no-implied-eval": "off",
          "typescript/no-base-to-string": "off",
          "typescript/no-redundant-type-constituents": "off",
        },
      },
    ],
    rules: {
      // `ok && run()` and `cond ? a() : b()` as statements are the house style.
      "no-unused-expressions": ["warn", { allowShortCircuit: true, allowTernary: true }],
      "unicorn/no-useless-fallback-in-spread": "off",
    },
  },
});
