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
  PassingPatch,
  Recheck,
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

/** Plain words for why a module stopped, by the start of its reason. The first match wins. */
const STOPPED: readonly (readonly [RegExp, string])[] = [
  [/^dependency .* (parked|refused|waiting)/, "waits for a module it depends on"],
  [/^test_keeper_failed: .*cost_cap/, "writing tests hit the cost cap"],
  [/^test_keeper_failed: .*worker error/, "Tirion's session did not start"],
  [/^test_keeper_failed/, "no new tests could be written"],
  [/^tests_failed/, "the new tests fail on the old JDK"],
  [/^attempt_limit/, "ran out of attempts"],
  [/^capture_failed/, "does not build or test on the old JDK"],
  [/^codemod step/, "the recipe failed"],
  [/^the codemod changed/, "the recipe changed its tests"],
  [/^unchanged/, "nothing to change"],
  [/^awaiting merge of test pull request/, "a person has to merge its tests first"],
  [/^approval/, "waits for a person's approval"],
  [/^gitar_blocking/, "Gitar asked for changes"],
  [/^sonar/, "SonarQube failed the gate"],
  [/^error: the checks changed the patch/, "the patch changed under the checks"],
  [/^error/, "a step failed with an error"],
  [/^(time|night|window|stopped|not started|queued)/, "the night ended first"],
];

export function causeOf(reason: string | null): string | null {
  if (reason === null) return null;
  const found = STOPPED.find(([mark]) => mark.test(reason));
  return (
    found?.[1] ??
    reason
      .split(/[:;\n]/, 1)[0]
      ?.replaceAll("_", " ")
      .slice(0, 60) ??
    null
  );
}

/** The kinds a reader follows, in plain words. Every other kind stays out of the replay. */
const SAID: Record<string, string> = {
  module_started: "starts with its tests",
  test_keeper_started: "has too few tests, so Tirion writes some",
  codemod_started: "goes to the recipe",
  attempt_started: "goes to Tirion",
  challenge_refused: "is sent back by the Challenger",
  "gatekeeper.pull_request": "has a pull request",
  "gatekeeper.sonar.passed": "passes the SonarQube gate",
  "gatekeeper.sonar.failed": "fails the SonarQube gate",
  "gatekeeper.gitar.passed": "passes Gitar's review",
  "gatekeeper.gitar.failed": "is stopped by Gitar's review",
  "gatekeeper.reattempt_requested": "goes back for another attempt",
  approval_requested: "asks a person to approve the merge",
  "controller.resubmitted": "is picked up again after a restart",
};

const ENDED: Record<string, string> = {
  module_merged: "is merged to main",
  module_refused: "is refused",
  module_parked: "is parked",
  module_skipped: "is skipped",
};

/** What a module has shown so far, enough to say which station it stands at. */
interface Progress {
  station: number;
  sonar: boolean;
  gitar: boolean;
}

function advance(p: Progress, kind: string): void {
  const reach = (station: number) => {
    p.station = Math.max(p.station, station);
  };
  if (kind === "module_started") {
    p.station = 1;
    p.sonar = false;
    p.gitar = false;
  } else if (kind === "codemod_started") reach(2);
  else if (kind === "attempt_started") reach(3);
  else if (kind === "gatekeeper.pull_request") reach(4);
  else if (kind.startsWith("gatekeeper.sonar.")) reach(5);
  if (kind === "gatekeeper.sonar.passed") p.sonar = true;
  if (kind === "gatekeeper.gitar.passed") p.gitar = true;
  // SonarQube and Gitar read the pull request side by side; a module leaves SonarQube once it passed.
  if (p.sonar && kind.startsWith("gatekeeper.")) reach(p.gitar ? 7 : 6);
  if (kind === "module_merged") reach(8);
}

/** Builds one night from its `events.jsonl`. Lines that are not JSON objects are skipped. */
export function parseNight(epoch: string, jsonl: string): Night | null {
  const modules = new Map<string, NightModule>();
  // Tool events can name a run key as their repository; only a module the controller handled is one.
  const handled = new Set<string>();
  const progress = new Map<string, Progress>();
  const log: (Omit<LogLine, "m"> & { key: string | null })[] = [];
  let first: string | null = null;
  let clockOut: string | null = null;
  let sunrise: string | null = null;
  let spentUsd: number | null = null;
  // Before the plan the Scout reads the fleet; the replay shows that as one line, not thousands.
  const scouted = new Set<string>();
  const say = (ts: string, agent: string, text: string) =>
    log.push({ ts, agent, text, key: null, station: 0, state: "queued" });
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
      if (scouted.size > 0) say(ts, "scout", `has read ${scouted.size} repositories`);
      say(ts, "controller", "opens the night");
    }
    if (clockOut === null) {
      if (kind === "scout_done" && repo !== null) scouted.add(repo);
      continue;
    }
    if (kind === "controller.night_ended") {
      sunrise = ts;
      say(ts, "controller", "ends the night");
    }
    if (kind === "controller.heartbeat" || kind === "controller.night_ended") {
      const spent = field(event.data, "spentUsd");
      if (typeof spent === "number") spentUsd = spent;
    }
    const module = str(event.module);
    if (repo === null || module === null) continue;
    const key = `${repo}/${module}`;
    const entry = modules.get(key) ?? {
      repo,
      module,
      state: "queued",
      reason: null,
      pullRequest: null,
      cause: null,
      station: 0,
    };
    modules.set(key, entry);
    const at = progress.get(key) ?? { station: 0, sonar: false, gitar: false };
    progress.set(key, at);
    if (kind === "controller.submitted" || kind === "module_started" || END_STATES[kind])
      handled.add(key);
    advance(at, kind);
    entry.station = at.station;
    if (kind === "module_started") entry.state = "running";
    const end = END_STATES[kind];
    if (end !== undefined) {
      entry.state = end;
      entry.reason = str(field(event.data, "reason"));
      entry.cause = end === "merged" ? null : causeOf(entry.reason);
      entry.pullRequest = str(field(event.data, "pullRequest")) ?? entry.pullRequest;
    }
    const said = ENDED[kind] ?? SAID[kind];
    if (said === undefined) continue;
    const text = end !== undefined && entry.cause !== null ? `${said}: ${entry.cause}` : said;
    // An agent and the pipeline both record how a module ended; the replay says it once.
    if (log.findLast((l) => l.key === key)?.text === text) continue;
    log.push({
      ts,
      agent: str(event.agent) ?? "",
      text,
      key,
      station: at.station,
      state: entry.state,
    });
  }
  if (first === null) return null;
  clockOut ??= first;
  const kept = [...modules.entries()].filter(([k]) => handled.has(k));
  const indexOf = new Map(kept.map(([k], i) => [k, i]));
  const list = kept.map(([, m]) => m);
  const counts: Record<ModuleState, number> = {
    merged: 0,
    refused: 0,
    parked: 0,
    skipped: 0,
    running: 0,
    queued: 0,
  };
  for (const m of list) counts[m.state] += 1;
  return {
    epoch,
    clockOut,
    sunrise,
    modules: list,
    counts,
    spentUsd,
    log: log.flatMap(({ key, ...line }) => {
      const m = key === null ? null : indexOf.get(key);
      return m === undefined ? [] : [{ ...line, m }];
    }),
  };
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
    // A run stopped at the time limit was judged: it did not finish, so it did not pass.
    const infra = (c[cInfra] ?? "").replace(/^"/, "");
    if (infra !== "" && !infra.startsWith("stopped at the time limit")) {
      a.unscorable.push(c[cRepo] ?? "");
      continue;
    }
    a.scored += 1;
    if (c[cPass] === "1") a.passed += 1;
    if (c[cMax] === "1") a.passedMaximal += 1;
  }
  return [...arms.values()];
}

/** The patches the benchmark accepts and what the crew's checks said to each. */
export function parsePassing(text: string): PassingPatch[] {
  return text
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => {
      const [repo = "", arm = "", , accepted, refused, , ...reason] = line.split(",");
      const outcome =
        Number(refused) > 0 ? "refused" : Number(accepted) > 0 ? "accepted" : "not_judged";
      return { repo, arm, outcome, reason: reason.join(",") } satisfies PassingPatch;
    });
}

/** The recheck by repository: one module that differs makes the repository differ. */
export function parseRecheck(text: string): Recheck | null {
  const rows = text
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(","));
  if (rows.length === 0) return null;
  const repos = new Map<string, Set<string>>();
  let calls = 0;
  for (const c of rows) {
    const repo = c[0] ?? "";
    repos.set(repo, (repos.get(repo) ?? new Set()).add(c[4] ?? ""));
    calls += Number(c[5] ?? 0) || 0;
  }
  const different = [...repos].filter(([, r]) => r.has("different")).map(([repo]) => repo);
  const same = [...repos].filter(([, r]) => r.has("same") && !r.has("different")).length;
  return { calls, repos: repos.size, same, different };
}

/** Reads the counts in the first sentence of `docs/EVIDENCE.md`; null when it is not there. */
export function parseEvidence(text: string): { prs: number; gateFailed: number } | null {
  const m = /Of (\d+) pull requests, SonarQube's gate failed (\d+)/.exec(text);
  return m === null ? null : { prs: Number(m[1]), gateFailed: Number(m[2]) };
}
