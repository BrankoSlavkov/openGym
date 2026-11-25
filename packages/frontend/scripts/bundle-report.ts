// Bundle size report and budget (migration-plan.md, S0).
//
//   node scripts/bundle-report.ts [distDir]            prints the initial load and the largest chunks
//   node scripts/bundle-report.ts [distDir] --check    fails when the initial load is over budget
//
// "Initial" is what index.html makes the browser fetch before the app can draw: the entry
// script, every modulepreload and the stylesheets. Sizes are gzip, as served by nginx.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

export interface Budget {
  /** gzip bytes of the scripts index.html loads up front */
  initialJs: number;
  /** gzip bytes of the stylesheets index.html loads up front */
  initialCss: number;
  /** gzip bytes of the largest single lazy chunk */
  largestChunk: number;
}

export interface Report {
  initialJs: number;
  initialCss: number;
  initialFiles: string[];
  chunks: { file: string; gzip: number }[];
}

const gz = (file: string) => gzipSync(readFileSync(file)).length;

export function bundleReport(dist: string): Report {
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const initialFiles = [...html.matchAll(/(?:src|href)="\.?\/?([^"]+\.(?:js|css))"/g)].map(
    (m) => m[1] ?? "",
  );
  const assets = join(dist, "assets");
  const chunks = readdirSync(assets)
    .filter((f) => f.endsWith(".js") && statSync(join(assets, f)).isFile())
    .map((f) => ({ file: "assets/" + f, gzip: gz(join(assets, f)) }))
    .sort((a, b) => b.gzip - a.gzip);
  const sum = (ext: string) =>
    initialFiles.filter((f) => f.endsWith(ext)).reduce((n, f) => n + gz(join(dist, f)), 0);
  return { initialJs: sum(".js"), initialCss: sum(".css"), initialFiles, chunks };
}

export function overBudget(report: Report, budget: Budget): string[] {
  const initial = new Set(report.initialFiles);
  const largestLazy = report.chunks.find((c) => !initial.has(c.file));
  const out: string[] = [];
  if (report.initialJs > budget.initialJs)
    out.push(`initial JS ${kb(report.initialJs)} > budget ${kb(budget.initialJs)}`);
  if (report.initialCss > budget.initialCss)
    out.push(`initial CSS ${kb(report.initialCss)} > budget ${kb(budget.initialCss)}`);
  if (largestLazy && largestLazy.gzip > budget.largestChunk)
    out.push(`${largestLazy.file} ${kb(largestLazy.gzip)} > budget ${kb(budget.largestChunk)}`);
  return out;
}

const kb = (n: number) => (n / 1024).toFixed(1) + " KB";

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const here = fileURLToPath(new URL("..", import.meta.url));
  const args = process.argv.slice(2);
  const dist = resolve(args.find((a) => !a.startsWith("--")) ?? join(here, "dist"));
  const report = bundleReport(dist);
  console.log(
    `initial JS  ${kb(report.initialJs)} gzip (${report.initialFiles.filter((f) => f.endsWith(".js")).length} files)`,
  );
  console.log(`initial CSS ${kb(report.initialCss)} gzip`);
  console.log("largest chunks:");
  for (const c of report.chunks.slice(0, 12)) console.log(`  ${kb(c.gzip).padStart(9)}  ${c.file}`);
  if (args.includes("--check")) {
    const budget = JSON.parse(readFileSync(join(here, "bundle-budget.json"), "utf8")) as Budget;
    const over = overBudget(report, budget);
    if (over.length) {
      console.error("Over budget:\n  " + over.join("\n  "));
      process.exit(1);
    }
    console.log("Within budget.");
  }
}
