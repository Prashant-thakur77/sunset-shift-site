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
}

export interface LogLine {
  ts: string;
  agent: string;
  kind: string;
  where: string;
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

export interface SiteData {
  generatedAt: string;
  source: string;
  journal: JournalEntry[];
  night: Night | null;
}
