import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import type { SiteData } from "./src/data/model.ts";
import type { ReportsData } from "./src/data/reports.ts";
import { DOC_PAGES, docPage } from "./src/render/docs.ts";
import { home } from "./src/render/home.ts";
import { built, gates, night, notFound, proof, run, watch } from "./src/render/pages.ts";
import { alternate } from "./src/render/paper.ts";
import { logPage, reportPage, reports } from "./src/render/reports.ts";
import { footer, header } from "./src/render/site.ts";
import { stack } from "./src/render/stack.ts";

const STORED = resolve("src/data/generated/reports.json");
const records: ReportsData = existsSync(STORED)
  ? (JSON.parse(readFileSync(STORED, "utf8")) as ReportsData)
  : { readAt: "", runs: [], own: [], fleet: [], issues: [] };
const id = (epoch: string) => epoch.replaceAll("-", "_");
/** The page of each run's report, when it has one, and of its log. */
const RUN_PAGES = records.runs.flatMap((r) => [
  ...(r.report === null
    ? []
    : [{ key: `report_${id(r.epoch)}`, path: `reports/${r.epoch}/`, html: () => reportPage(r) }]),
  { key: `log_${id(r.epoch)}`, path: `reports/${r.epoch}/log/`, html: () => logPage(r) },
]);
/** Pages that set their own grounds. */
const PLAIN = new Set(["proof", ...RUN_PAGES.map((p) => p.key)]);

const PAGES: Record<string, string> = {
  main: "index.html",
  night: "night/index.html",
  gates: "gates/index.html",
  stack: "stack/index.html",
  proof: "proof/index.html",
  watch: "watch/index.html",
  run: "run/index.html",
  built: "built/index.html",
  notFound: "404.html",
  reports: "reports/index.html",
  ...Object.fromEntries(RUN_PAGES.map((p) => [p.key, `${p.path}index.html`])),
  ...Object.fromEntries(DOC_PAGES.map((p) => [p.key, `${p.path.slice(1)}index.html`])),
};

const RENDER: Record<string, (data: SiteData) => string> = {
  home,
  night,
  gates,
  stack,
  proof,
  watch,
  run,
  built,
  notFound,
  reports: () => reports(records),
  ...Object.fromEntries(RUN_PAGES.map((p) => [p.key, p.html])),
  ...Object.fromEntries(DOC_PAGES.map((p) => [p.key, (data: SiteData) => docPage(p, data)])),
};

function loadData(): SiteData {
  return JSON.parse(readFileSync(resolve("src/data/generated/site-data.json"), "utf8")) as SiteData;
}

/** Fills `<!--@header /path/-->`, `<!--@footer-->` and `<!--@render name-->` with build-time markup. */
function render(): Plugin {
  return {
    name: "sunset-render",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        const data = loadData();
        const path = /<!--@header (\S+)-->/.exec(html)?.[1] ?? "/";
        return html
          .replace(/<!--@header (\S+)-->/, () => header(path))
          .replace("<!--@footer-->", () => footer(data, path))
          .replace(/<!--@render (\w+)-->/, (_m, name: string) => {
            const fn = RENDER[name];
            if (fn === undefined) throw new Error(`no renderer named ${name}`);
            return PLAIN.has(name) ? fn(data) : alternate(fn(data));
          });
      },
    },
  };
}

export default defineConfig({
  appType: "mpa",
  plugins: [render()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(Object.entries(PAGES).map(([k, v]) => [k, resolve(v)])),
    },
  },
});
