import type {
  BenchArm,
  ChaosKill,
  Finding,
  JournalEntry,
  LogLine,
  ModuleState,
  Night,
  NightlyLimits,
  NightModule,
  OmegaGroup,
  OmegaRow,
  SonarMeasures,
  TirionRun,
  TirionUse,
} from "../src/data/model.ts";

const HEADING = /^## \[#(\d+)\]\((\S+)\) (.+)$/;

function tokens(value: string, unit: string): number {
  const n = Number.parseFloat(value);
  return Math.round(unit === "M" ? n * 1_000_000 : unit === "K" ? n * 1_000 : n);
}

/** Reads the numbers of a "Tirion: ..." line. Returns null when the line has no cost. */
export function parseTirion(line: string): { use: TirionUse; note: string } | null {
  const runs = /(\d+) runs?/.exec(line);
  const sessions = /in (\d+) sessions?/.exec(line);
  const input = /([\d.]+)([MK]?) input/.exec(line);
  const output = /([\d.]+)([MK]?) output/.exec(line);
  const usd = /\$(\d+(?:\.\d+)?)/.exec(line);
  if (runs === null || usd === null) return null;
  const end = line.indexOf(usd[0]) + usd[0].length;
  return {
    use: {
      runs: Number(runs[1]),
      sessions: sessions === null ? null : Number(sessions[1]),
      inputTokens: input === null ? 0 : tokens(input[1] ?? "0", input[2] ?? ""),
      outputTokens: output === null ? 0 : tokens(output[1] ?? "0", output[2] ?? ""),
      usd: Number(usd[1]),
    },
    note: line.slice(end).replace(/^\./, "").trim(),
  };
}

function cells(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

/** Parses `docs/build-journal.md`: one entry per `## [#n](url) Title` section. */
export function parseJournal(text: string): JournalEntry[] {
  const entries: JournalEntry[] = [];
  let current: JournalEntry | null = null;
  for (const line of text.split("\n")) {
    const head = HEADING.exec(line);
    if (head !== null) {
      current = {
        pr: Number(head[1]),
        url: head[2] ?? "",
        title: head[3] ?? "",
        findings: [],
        coverage: null,
        gateFailed: false,
        tirion: null,
        note: "",
      };
      entries.push(current);
      continue;
    }
    if (current === null) continue;
    if (line.startsWith("|") && !line.startsWith("| ---") && !line.startsWith("| Source")) {
      const [source = "", finding = "", result = ""] = cells(line);
      const f: Finding = { source, finding, result };
      current.findings.push(f);
      const cov = /^Gate passed, ([\d.]+)% coverage/.exec(finding);
      if (cov !== null && source.startsWith("SonarQube")) current.coverage = Number(cov[1]);
      if (source.startsWith("SonarQube") && finding.startsWith("Gate failed"))
        current.gateFailed = true;
    } else if (/^SonarQube gate passed at [\d.]+% coverage/.test(line)) {
      // Later entries state the gate's result as a sentence instead of a table row.
      current.coverage = Number(/at ([\d.]+)%/.exec(line)?.[1]);
    } else if (line.startsWith("Tirion:")) {
      const parsed = parseTirion(line);
      if (parsed !== null) {
        current.tirion = parsed.use;
        current.note = parsed.note;
      }
    }
  }
  return entries;
}

const END_STATES: Record<string, ModuleState> = {
  module_merged: "merged",
  module_refused: "refused",
  module_parked: "parked",
  module_skipped: "skipped",
};

interface RawEvent {
  ts?: unknown;
  agent?: unknown;
  kind?: unknown;
  repo?: unknown;
  module?: unknown;
  data?: unknown;
}

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);

function field(data: unknown, key: string): unknown {
  return typeof data === "object" && data !== null
    ? (data as Record<string, unknown>)[key]
    : undefined;
}

/** Builds one night from its `events.jsonl`. Lines that are not JSON objects are skipped. */
/** Kinds too frequent to replay line by line: connection chatter and the Scout's per-repository reads. */
const QUIET_KINDS = new Set([
  "controller.heartbeat",
  "sonar_part_unavailable",
  "sonar_mcp_connected",
  "reactor_read",
  "clone_refreshed",
  "clone_done",
  "scout_started",
]);

export function parseNight(epoch: string, jsonl: string, logLimit = 1500): Night | null {
  const modules = new Map<string, NightModule>();
  // Tool events can name a run key as their repository; only a module the controller handled is one.
  const handled = new Set<string>();
  const log: LogLine[] = [];
  let first: string | null = null;
  let clockOut: string | null = null;
  let sunrise: string | null = null;
  let spentUsd: number | null = null;
  // Before the plan the Scout reads the fleet; the replay shows that as one line, not thousands.
  const scouted = new Set<string>();
  for (const raw of jsonl.split("\n")) {
    if (raw.trim() === "") continue;
    let event: RawEvent;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null) continue;
      event = parsed as RawEvent;
    } catch {
      continue;
    }
    const ts = str(event.ts);
    const kind = str(event.kind);
    if (ts === null || kind === null) continue;
    first ??= ts;
    // The Scout reads the fleet before the window opens; the night itself starts with its plan.
    const repo = str(event.repo);
    if (kind === "controller.planned" && clockOut === null) {
      clockOut = ts;
      if (scouted.size > 0)
        log.push({ ts, agent: "scout", kind: `read ${scouted.size} repositories`, where: "" });
    }
    if (clockOut === null) {
      if (kind === "scout_done" && repo !== null) scouted.add(repo);
      continue;
    }
    const module = str(event.module);
    if (kind === "controller.night_ended") sunrise = ts;
    if (kind === "controller.heartbeat") {
      const spent = field(event.data, "spentUsd");
      if (typeof spent === "number") spentUsd = spent;
    }
    if (repo !== null && module !== null) {
      const key = `${repo}/${module}`;
      const entry = modules.get(key) ?? {
        repo,
        module,
        state: "queued",
        reason: null,
        pullRequest: null,
      };
      if (kind === "controller.submitted" || kind === "module_started" || END_STATES[kind])
        handled.add(key);
      if (kind === "module_started") entry.state = "running";
      const end = END_STATES[kind];
      if (end !== undefined) {
        entry.state = end;
        entry.reason = str(field(event.data, "reason"));
        entry.pullRequest = str(field(event.data, "pullRequest")) ?? entry.pullRequest;
      }
      modules.set(key, entry);
    }
    if (log.length < logLimit && !QUIET_KINDS.has(kind)) {
      log.push({
        ts,
        agent: str(event.agent) ?? "",
        kind,
        where: repo !== null && module !== null ? `${repo}/${module}` : "",
      });
    }
  }
  if (first === null) return null;
  clockOut ??= first;
  const list = [...modules.entries()].filter(([k]) => handled.has(k)).map(([, m]) => m);
  const counts: Record<ModuleState, number> = {
    merged: 0,
    refused: 0,
    parked: 0,
    skipped: 0,
    running: 0,
    queued: 0,
  };
  for (const m of list) counts[m.state] += 1;
  return { epoch, clockOut, sunrise, modules: list, counts, spentUsd, log };
}

const RUN_ROW =
  /^\| (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) \| `([^`]+)` run \d+ \| .* \| `((?:sess_[0-9a-f]+)?)` \| ([^|]*?) \| ([^|]+?) \| \$(\d+(?:\.\d+)?) \|$/;

/** Reads every run row of `docs/tirion-runs.md`, in file order. Other lines are skipped. */
export function parseRuns(text: string): TirionRun[] {
  const runs: TirionRun[] = [];
  for (const line of text.split("\n")) {
    const m = RUN_ROW.exec(line.trim());
    if (m === null) continue;
    const [, finished = "", brief = "", session = "", model = "", result = "", usd = "0"] = m;
    runs.push({
      finished,
      brief,
      session,
      model: model === "not reported" || model === "" ? null : model,
      result,
      sessionUsd: Number.parseFloat(usd),
    });
  }
  return runs;
}

/** Reads `results/chaos.csv` or `results/chaos-control.csv`. Rows that do not parse are skipped. */
export function parseChaos(text: string): ChaosKill[] {
  const [header = "", ...rows] = text.trim().split("\n");
  const cols = header.split(",");
  const at = (name: string) => cols.indexOf(name);
  const kills: ChaosKill[] = [];
  for (const row of rows) {
    const cells = row.split(",");
    const get = (name: string) => cells[at(name)] ?? "";
    const n = Number.parseInt(get("n"), 10);
    const seed = Number.parseInt(get("seed"), 10);
    if (Number.isNaN(n) || Number.isNaN(seed)) continue;
    const recover = Number.parseFloat(get("recover_s"));
    kills.push({
      n,
      seed,
      target: get("target"),
      step: get("step"),
      moment: get("moment"),
      recoverS: Number.isNaN(recover) ? null : recover,
      repeated: Number.parseInt(get("repeated"), 10) || 0,
      lost: Number.parseInt(get("lost"), 10) || 0,
    });
  }
  return kills;
}

/** The night window and limits from `config/nightly.json`; null when the file is missing or unreadable. */
export function parseNightly(text: string | null): NightlyLimits | null {
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const str = (k: string) => (typeof o[k] === "string" ? (o[k] as string) : null);
  const num = (k: string) => (typeof o[k] === "number" ? (o[k] as number) : null);
  const start = str("start");
  const end = str("end");
  const maxModules = num("maxModulesPerNight");
  const maxAttempts = num("maxAttemptsPerModule");
  if (start === null || end === null || maxModules === null || maxAttempts === null) return null;
  return { timezone: str("timezone") ?? "UTC", start, end, maxModules, maxAttempts };
}

/**
 * Reads the tables of `docs/omega-map.md`. Each `## ` heading starts a group; each table row names
 * the Omega parts in backticks, the call sites as links relative to `docs/`, and what they do.
 * Links become absolute GitHub URLs under `blobBase` (such as `https://github.com/o/r/blob/main`).
 */
export function parseOmegaMap(text: string, blobBase: string): OmegaGroup[] {
  const groups: OmegaGroup[] = [];
  let current: OmegaGroup | null = null;
  for (const line of text.split("\n")) {
    const h = /^## (.+)$/.exec(line);
    if (h !== null) {
      current = { title: (h[1] ?? "").trim(), rows: [] };
      groups.push(current);
      continue;
    }
    if (current === null || !line.startsWith("|")) continue;
    const cells = line
      .slice(1, line.endsWith("|") ? -1 : undefined)
      .split(" | ")
      .map((c) => c.trim());
    if (cells.length < 3 || /^-+$/.test(cells[0] ?? "") || cells[0] === "Omega part") continue;
    const parts = [...(cells[0] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "");
    const where = [...(cells[1] ?? "").matchAll(/\[`?([^\]`]+)`?\]\(([^)]+)\)/g)].map((m) => ({
      label: m[1] ?? "",
      href: `${blobBase}/${(m[2] ?? "").replace(/^(\.\.\/)+/, "")}`,
    }));
    const row: OmegaRow = { parts, where, what: cells.slice(2).join(" | ") };
    if (parts.length > 0) current.rows.push(row);
  }
  return groups.filter((g) => g.rows.length > 0);
}

/** Reads SonarQube Cloud's `api/measures/component` answer. Null when a measure is missing. */
export function parseSonar(json: unknown, readAt: string): SonarMeasures | null {
  const measures = (json as { component?: { measures?: { metric: string; value: string }[] } })
    ?.component?.measures;
  if (!Array.isArray(measures)) return null;
  const v = new Map(measures.map((m) => [m.metric, m.value]));
  const num = (k: string): number | null => {
    const x = v.get(k);
    return x === undefined || Number.isNaN(Number(x)) ? null : Number(x);
  };
  const gate = v.get("alert_status");
  const nums = {
    coverage: num("coverage"),
    bugs: num("bugs"),
    vulnerabilities: num("vulnerabilities"),
    codeSmells: num("code_smells"),
    hotspots: num("security_hotspots"),
    duplication: num("duplicated_lines_density"),
    lines: num("ncloc"),
  };
  if (gate === undefined || Object.values(nums).some((n) => n === null)) return null;
  return {
    readAt,
    gate,
    coverage: nums.coverage ?? 0,
    bugs: nums.bugs ?? 0,
    vulnerabilities: nums.vulnerabilities ?? 0,
    codeSmells: nums.codeSmells ?? 0,
    hotspots: nums.hotspots ?? 0,
    duplication: nums.duplication ?? 0,
    lines: nums.lines ?? 0,
  };
}

/**
 * Reads a MigrationBench results file: one row per repository and arm. A row with an
 * `infra_failure` could not be scored and is left out of `scored`, `passed` and `passedMaximal`.
 * Arms A, B and D are always returned, in that order; an arm with no rows has `repos` 0.
 */
export function parseBench(text: string): BenchArm[] {
  const lines = text.trim().split("\n");
  const head = (lines[0] ?? "").split(",");
  const col = (name: string) => head.indexOf(name);
  const [cArm, cRepo, cPass, cMax, cUsd, cInfra] = [
    col("arm"),
    col("repo"),
    col("passed"),
    col("passed_maximal"),
    col("usd"),
    col("infra_failure"),
  ];
  const arms = new Map<string, BenchArm>(
    ["A", "B", "D"].map((a) => [
      a,
      { arm: a, repos: 0, scored: 0, passed: 0, passedMaximal: 0, usd: 0, unscorable: [] },
    ]),
  );
  if (cArm < 0 || cPass < 0) return [...arms.values()];
  for (const line of lines.slice(1)) {
    const c = line.split(",");
    const a = arms.get(c[cArm] ?? "");
    if (a === undefined) continue;
    a.repos += 1;
    a.usd += Number(c[cUsd] ?? 0) || 0;
    if ((c[cInfra] ?? "") !== "") {
      a.unscorable.push(c[cRepo] ?? "");
      continue;
    }
    a.scored += 1;
    if (c[cPass] === "1") a.passed += 1;
    if (c[cMax] === "1") a.passedMaximal += 1;
  }
  return [...arms.values()];
}
