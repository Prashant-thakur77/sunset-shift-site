import type { ModuleState } from "./model.ts";

export interface PullRequest {
  repo: string;
  number: number;
  title: string;
  url: string;
  state: "merged" | "open" | "closed";
  /** When it merged, or was opened when it did not. */
  at: string;
}

/** One stored run of the crew, from a folder under `runs/`. */
export interface RunRecord {
  epoch: string;
  from: string;
  to: string;
  counts: Record<ModuleState, number> | null;
  events: number;
  /** The first sentence of the report. */
  greeting: string | null;
  /** The body of `report.html` as the crew wrote it, without its title. */
  report: string | null;
  log: string[];
  issue: string | null;
}

export interface ReportsData {
  readAt: string;
  runs: RunRecord[];
  own: PullRequest[];
  fleet: PullRequest[];
  issues: PullRequest[];
}
