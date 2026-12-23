/** Collects every stored run and pull request for the reports pages, and writes their entry files. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { esc } from "../src/art/svg.ts";
import type { PullRequest, ReportsData, RunRecord } from "../src/data/reports.ts";
import { parseNight } from "./parse.ts";

const SITE = "https://sunset-shift.prashantthakur.dev";
const OUT = "src/data/generated/reports.json";
const repo = process.env.SUNSET_REPO;
if (repo === undefined) throw new Error("SUNSET_REPO must name a checkout of the main repository");
const root = repo;

const text = (path: string) =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : null;
/** A log can name folders of the machine it ran on; those say nothing to a reader. */
const clean = (s: string) => s.replaceAll(/\/home\/[a-z]+/g, "~");

async function github(path: string): Promise<unknown> {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { "User-Agent": "sunset-shift-site" },
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${path}`);
  return res.json();
}

interface Found {
  number: number;
  title: string;
  html_url: string;
  state: string;
  created_at: string;
  pull_request?: { merged_at: string | null };
}

async function search(query: string): Promise<PullRequest[]> {
  const all: PullRequest[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const got = (await github(
      `search/issues?q=${encodeURIComponent(query)}&sort=created&order=desc&per_page=100&page=${page}`,
    )) as { total_count: number; items: Found[] };
    for (const i of got.items) {
      const merged = i.pull_request?.merged_at ?? null;
      all.push({
        repo: i.html_url.split("/")[4] ?? "",
        number: i.number,
        title: i.title,
        url: i.html_url,
        state: merged !== null ? "merged" : i.state === "open" ? "open" : "closed",
        at: merged ?? i.created_at,
      });
    }
    if (all.length >= got.total_count || got.items.length === 0) break;
  }
  return all;
}

const old: ReportsData | null = existsSync(OUT)
  ? (JSON.parse(readFileSync(OUT, "utf8")) as ReportsData)
  : null;

async function lists(): Promise<Pick<ReportsData, "own" | "fleet" | "issues">> {
  try {
    return {
      own: await search("repo:Prashant-thakur77/sunset-shift is:pr"),
      fleet: await search("org:sunset-shift-fleet is:pr"),
      issues: await search("repo:sunset-shift-fleet/night-reports is:issue"),
    };
  } catch (error) {
    if (old === null) throw error;
    console.log(`reports: kept the stored lists (${String(error)})`);
    return { own: old.own, fleet: old.fleet, issues: old.issues };
  }
}

const got = await lists();
const runs: RunRecord[] = readdirSync(join(root, "runs"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .toSorted()
  .toReversed()
  .map((epoch) => {
    const events = text(`runs/${epoch}/events.jsonl`) ?? "";
    const times = [...events.matchAll(/^\{"ts":"([^"]+)"/gm)].map((m) => m[1] ?? "").toSorted();
    const html = text(`runs/${epoch}/report.html`);
    const night = parseNight(epoch, events);
    return {
      epoch,
      from: times[0] ?? "",
      to: times.at(-1) ?? "",
      counts: night?.counts ?? null,
      events: times.length,
      greeting: /class="greeting"[^>]*>([^<]+)</.exec(html ?? "")?.[1] ?? null,
      report:
        html === null
          ? null
          : clean(/<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "").replace(
              /<h1[^>]*>[\s\S]*?<\/h1>/,
              "",
            ),
      log: clean(text(`runs/${epoch}/night-shift.log`) ?? "")
        .split("\n")
        .filter((l) => l !== ""),
      issue: got.issues.find((i) => i.title.endsWith(epoch))?.url ?? null,
    };
  });
const data: ReportsData = { readAt: new Date().toISOString(), runs, ...got };
mkdirSync("src/data/generated", { recursive: true });
writeFileSync(OUT, `${JSON.stringify(data)}\n`);

const base = readFileSync("stack/index.html", "utf8");
function stub(path: string, key: string, title: string, line: string): void {
  const html = base
    .replace(/<title>.*<\/title>/, `<title>${esc(title)} · Sunset Shift</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(line)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)} · Sunset Shift`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(line)}`)
    .replaceAll(`${SITE}/stack/`, `${SITE}${path}`)
    .replace('data-page="stack"', 'data-page="reports"')
    .replace("<!--@header /stack/-->", `<!--@header ${path}-->`)
    .replace("<!--@render stack-->", `<!--@render ${key}-->`);
  mkdirSync(`.${path}`, { recursive: true });
  writeFileSync(`.${path}index.html`, html);
}
const paths = ["/reports/"];
stub(
  "/reports/",
  "reports",
  "Every report and log",
  "Every run of the crew: its report, its full log, its pull requests and its issues.",
);
for (const r of runs) {
  const id = r.epoch.replaceAll("-", "_");
  if (r.report !== null) {
    const path = `/reports/${r.epoch}/`;
    stub(path, `report_${id}`, `Report ${r.epoch}`, r.greeting ?? `The report of run ${r.epoch}.`);
    paths.push(path);
  }
  const path = `/reports/${r.epoch}/log/`;
  stub(path, `log_${id}`, `Log ${r.epoch}`, `All ${r.log.length} lines of the log of ${r.epoch}.`);
  paths.push(path);
}
const map = readFileSync("public/sitemap.xml", "utf8")
  .split("\n")
  .filter((l) => !l.includes(`${SITE}/reports/`))
  .join("\n");
writeFileSync(
  "public/sitemap.xml",
  map.replace(
    "</urlset>",
    `${paths.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join("\n")}\n</urlset>`,
  ),
);
console.log(
  `reports: ${runs.length} runs, ${got.own.length} own and ${got.fleet.length} fleet pull requests, ${got.issues.length} issues`,
);
