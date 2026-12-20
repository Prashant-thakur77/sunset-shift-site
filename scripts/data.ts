/**
 * Writes `src/data/generated/site-data.json` from the main repository's files.
 * Source: `SUNSET_REPO` (a local checkout) when set, otherwise the public repository on GitHub.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Night, SiteData } from "../src/data/model.ts";
import { parseChaos, parseJournal, parseNight, parseNightly, parseRuns } from "./parse.ts";

const REPO = "Prashant-thakur77/sunset-shift";
const RAW = `https://raw.githubusercontent.com/${REPO}/main`;
const API = `https://api.github.com/repos/${REPO}/contents`;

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
  for (const epoch of epochs.toReversed()) {
    const text = await read(`runs/${epoch}/events.jsonl`);
    night = text === null ? null : parseNight(epoch, text);
    if (night !== null) break;
  }
  const data: SiteData = {
    generatedAt: new Date().toISOString(),
    source: local === undefined ? `github.com/${REPO}` : "local checkout",
    journal: journalText === null ? [] : parseJournal(journalText),
    night,
    runs: parseRuns((await read("docs/tirion-runs.md")) ?? ""),
    soak: parseChaos((await read("results/chaos.csv")) ?? ""),
    control: parseChaos((await read("results/chaos-control.csv")) ?? ""),
    nightly: parseNightly(await read("config/nightly.json")),
  };
  mkdirSync("src/data/generated", { recursive: true });
  writeFileSync("src/data/generated/site-data.json", `${JSON.stringify(data, null, 1)}\n`);
  console.log(
    `site data: ${data.journal.length} journal entries, ${data.runs.length} Tirion runs, ${data.soak.length} soak kills, night ${night === null ? "none" : night.epoch}`,
  );
}

await main();
