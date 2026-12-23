/** Everything the site shows that is a fact. Written at build time by `scripts/data.ts`. */

export interface Finding {
  source: string;
  finding: string;
  result: string;
}

export interface TirionUse {
  runs: number;
  sessions: number | null;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

export interface JournalEntry {
  pr: number;
  url: string;
  title: string;
  findings: Finding[];
  /** SonarQube coverage on new code, when the entry states it. */
  coverage: number | null;
  /** True when a SonarQube row says the gate failed before the entry was fixed. */
  gateFailed: boolean;
  tirion: TirionUse | null;
  /** The rest of the Tirion line after the numbers, as written. */
  note: string;
}

export type ModuleState = "merged" | "refused" | "parked" | "skipped" | "running" | "queued";

export interface NightModule {
  repo: string;
  module: string;
  state: ModuleState;
  reason: string | null;
  pullRequest: string | null;
  /** Why it stopped, in a few plain words; null while it runs or once it merged. */
  cause: string | null;
  /** The furthest station it reached, an index into `STATIONS`. */
  station: number;
}

/** The stations of the line, in order. A module waits in the yard until its turn. */
export const STATIONS = [
  "Yard",
  "Tests",
  "Recipe",
  "Tirion",
  "Pull request",
  "SonarQube",
  "Gitar",
  "Challenger",
  "Main",
] as const;

/** One line of the replay: what happened, and where it leaves the module's lamp. */
export interface LogLine {
  ts: string;
  agent: string;
  text: string;
  /** Index into the night's modules; null for a line about the whole night. */
  m: number | null;
  station: number;
  state: ModuleState;
}

export interface Night {
  epoch: string;
  clockOut: string;
  sunrise: string | null;
  modules: NightModule[];
  counts: Record<ModuleState, number>;
  spentUsd: number | null;
  log: LogLine[];
}

/** One line of a module's time card: a station, when it was reached and what it found. */
export interface Punch {
  at: string;
  station: string;
  line: string;
  /** Seconds the step took; null when the step is a moment. */
  seconds: number | null;
  tone: "live" | "merged" | "refused" | "parked";
}

/** One merged module's way to main, read from the night's event log. */
export interface Migration {
  epoch: string;
  repo: string;
  module: string;
  pullRequest: number;
  /** What Tirion cost on this module. */
  usd: number;
  punches: Punch[];
}

/** One headless Tirion run from `docs/tirion-runs.md`. */
export interface TirionRun {
  /** Finish time, UTC, `YYYY-MM-DD HH:MM`. */
  finished: string;
  /** The brief, such as `001` or `pr32b`. */
  brief: string;
  /** Empty when the run stopped before Tirion opened a session. */
  session: string;
  /** Null when Tirion reported no model (most early stops). */
  model: string | null;
  result: string;
  /** Tirion's estimate for the whole session at the end of this run. */
  sessionUsd: number;
}

/** One kill of the chaos soak or its control run, from `results/chaos*.csv`. */
export interface ChaosKill {
  n: number;
  seed: number;
  target: string;
  step: string;
  moment: string;
  /** Seconds to the restarted crew's first event; null when it never restarted. */
  recoverS: number | null;
  repeated: number;
  lost: number;
}

/** The night window and limits, from `config/nightly.json`. */
export interface NightlyLimits {
  timezone: string;
  start: string;
  end: string;
  maxModules: number;
  maxAttempts: number;
}

/** One row of `docs/omega-map.md`: the Omega parts, where the crew calls them, and what they do. */
export interface OmegaRow {
  parts: string[];
  where: { label: string; href: string }[];
  what: string;
}

export interface OmegaGroup {
  title: string;
  rows: OmegaRow[];
}

/** SonarQube Cloud measures for the main branch, read at build time. Null when the API was unreachable. */
export interface SonarMeasures {
  readAt: string;
  gate: string;
  coverage: number;
  bugs: number;
  vulnerabilities: number;
  codeSmells: number;
  hotspots: number;
  duplication: number;
  lines: number;
}

/** One arm of the benchmark, from `results/eval-fresh-3-ABD.csv`. `scored` leaves out checkouts that failed. */
export interface BenchArm {
  arm: string;
  repos: number;
  scored: number;
  passed: number;
  passedMaximal: number;
  usd: number;
  unscorable: string[];
}

/** A patch the benchmark accepts, put through the crew's checks: `results/passing-patches-fresh-3-ABD.csv`. */
export interface PassingPatch {
  repo: string;
  arm: string;
  outcome: "accepted" | "refused" | "not_judged";
  reason: string;
}

/** The merged migrations called again on both Java versions: `results/recheck.csv`. */
export interface Recheck {
  calls: number;
  repos: number;
  same: number;
  different: string[];
}

export interface SiteData {
  generatedAt: string;
  source: string;
  journal: JournalEntry[];
  night: Night | null;
  /** The merged module shown on the home page; null until a published night has one. */
  migration: Migration | null;
  runs: TirionRun[];
  soak: ChaosKill[];
  control: ChaosKill[];
  nightly: NightlyLimits | null;
  omega: OmegaGroup[];
  sonar: SonarMeasures | null;
  bench: BenchArm[];
  passing: PassingPatch[];
  recheck: Recheck | null;
  /** Every merged pull request and how many the gate failed first, from docs/EVIDENCE.md. */
  evidence: { prs: number; gateFailed: number } | null;
  /** The documents shown as pages, by their path in the repository. */
  docs: Record<string, string>;
}
