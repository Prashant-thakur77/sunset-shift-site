/**
 * Writes `src/data/generated/site-data.json` from the main repository's files.
 * Source: `SUNSET_REPO` (a local checkout) when set, otherwise the public repository on GitHub.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Night, SiteData } from "../src/data/model.ts";
import { DOC_PAGES } from "../src/render/docs.ts";
import { parseMigration } from "./migration.ts";
import {
  parseBench,
  parseChaos,
  parseEvidence,
  parseJournal,
  parseNight,
  parseNightly,
  parseOmegaMap,
  parsePassing,
  parseRecheck,
  parseRuns,
  parseSonar,
} from "./parse.ts";

const REPO = "Prashant-thakur77/sunset-shift";
const RAW = `https://raw.githubusercontent.com/${REPO}/main`;
const API = `https://api.github.com/repos/${REPO}/contents`;
const SONAR =
  "https://sonarcloud.io/api/measures/component?component=Prashant-thakur77_sunset-shift&metricKeys=alert_status,coverage,bugs,vulnerabilities,code_smells,security_hotspots,duplicated_lines_density,ncloc";

/** The main branch's SonarQube Cloud measures; null when the API cannot be reached. */
async function sonar(): Promise<SiteData["sonar"]> {
  try {
    const res = await fetch(SONAR, { signal: AbortSignal.timeout(15000) });
    return res.ok ? parseSonar(await res.json(), new Date().toISOString()) : null;
  } catch {
    return null;
  }
}

async function remote(path: string): Promise<string | null> {
  const res = await fetch(`${RAW}/${path}`);
  return res.ok ? res.text() : null;
}

async function remoteDirs(path: string): Promise<string[]> {
  const res = await fetch(`${API}/${path}`, { headers: { accept: "application/vnd.github+json" } });
  if (!res.ok) return [];
  const list: unknown = await res.json();
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (e): e is { name: string; type: string } => typeof e?.name === "string" && e?.type === "dir",
    )
    .map((e) => e.name);
}

async function main(): Promise<void> {
  const local = process.env.SUNSET_REPO;
  const read = async (path: string): Promise<string | null> => {
    if (local === undefined) return remote(path);
    const file = join(local, path);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  };
  const dirs = async (path: string): Promise<string[]> => {
    if (local === undefined) return remoteDirs(path);
    const dir = join(local, path);
    return existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => d.name)
      : [];
  };

  const journalText = await read("docs/build-journal.md");
  const epochs = (await dirs("runs")).toSorted();
  let night: Night | null = null;
  let migration: SiteData["migration"] = null;
  for (const epoch of epochs.toReversed()) {
    const text = await read(`runs/${epoch}/events.jsonl`);
    night = text === null ? null : parseNight(epoch, text);
    // A day run is stored beside the nights; the site shows the last run that began in the evening.
    if (text !== null && night !== null && Number(night.clockOut.slice(11, 13)) >= 20) {
      migration = parseMigration(epoch, text);
      break;
    }
  }
  const docs: Record<string, string> = {};
  for (const p of DOC_PAGES) docs[p.file] = (await read(p.file)) ?? "";
  const data: SiteData = {
    generatedAt: new Date().toISOString(),
    source: local === undefined ? `github.com/${REPO}` : "local checkout",
    journal: journalText === null ? [] : parseJournal(journalText),
    night,
    migration,
    runs: parseRuns((await read("docs/tirion-runs.md")) ?? ""),
    soak: parseChaos((await read("results/chaos.csv")) ?? ""),
    control: parseChaos((await read("results/chaos-control.csv")) ?? ""),
    nightly: parseNightly(await read("config/nightly.json")),
    omega: parseOmegaMap(
      (await read("docs/omega-map.md")) ?? "",
      `https://github.com/${REPO}/blob/main`,
    ),
    sonar: await sonar(),
    bench: parseBench((await read("results/eval-fresh-3-ABD.csv")) ?? ""),
    passing: parsePassing((await read("results/passing-patches-fresh-3-ABD.csv")) ?? ""),
    recheck: parseRecheck((await read("results/recheck.csv")) ?? ""),
    evidence: parseEvidence((await read("docs/EVIDENCE.md")) ?? ""),
    docs,
  };
  mkdirSync("src/data/generated", { recursive: true });
  writeFileSync("src/data/generated/site-data.json", `${JSON.stringify(data, null, 1)}\n`);
  console.log(
    `site data: ${data.journal.length} journal entries, ${data.runs.length} Tirion runs, ${data.soak.length} soak kills, night ${night === null ? "none" : night.epoch}, ${data.omega.reduce((n, g) => n + g.rows.length, 0)} Omega rows, SonarQube ${data.sonar === null ? "unreachable" : data.sonar.gate}`,
  );
}

await main();
