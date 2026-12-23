/**
 * One run of the judge's kill test, copied from its own files: runs/<epoch>/events.jsonl and
 * chaos-driver/events.jsonl under the run's SUNSET_HOME. Anyone can run it again with the command
 * below; the fixtures, the remote and Tirion are local stand-ins, so no key and no network is used.
 */
export interface RehearsalStop {
  /** The step's name in the run's own log. */
  step: string;
  /** The same step in plain words, as the site shows it. */
  label: string;
  says: string;
  tone: "done" | "cut" | "back" | "ask" | "merged" | "parked" | "refused";
}

export const REHEARSAL = {
  command: "scripts/judge-kill.sh --seed 12",
  /** The soak behind results/chaos.csv: one kill per seed, 7 to 126 and 200 to 279. */
  soakCommand: "scripts/chaos-soak.sh --kills 120 --seed 7",
  soakMore: "scripts/chaos-soak.sh --kills 80 --seed 200",
  controlCommand: "scripts/chaos-soak.sh --kills 5 --seed 7 --without-reconcile",
  ranAt: "2026-12-18 18:53 UTC",
  seed: 12,
  /** Wall clock: kill planned 18:53:54.854, killed 18:53:57.328, remote asked 18:53:59.130. */
  killedAfter: 2.5,
  askedAfterKill: 1.8,
  /** As the kill test reports it. */
  recoverSeconds: 3.97,
  repeated: 0,
  lost: 0,
  stops: [
    {
      step: "characterize",
      label: "Record",
      says: "How the old code behaves, written down first",
      tone: "done",
    },
    { step: "codemod", label: "Rewrite", says: "Java 17 recipes applied", tone: "done" },
    {
      step: "gatekeep",
      label: "Killed",
      says: "The whole crew stopped while opening the pull request",
      tone: "cut",
    },
    {
      step: "restart",
      label: "Restart",
      says: "The same night picks up from its journal",
      tone: "back",
    },
    {
      step: "reconcile",
      label: "Ask first",
      says: "The pull request is already open, so it is not sent again",
      tone: "ask",
    },
    {
      step: "o/merged · core",
      label: "Repo A",
      says: "Merged once, receipt written",
      tone: "merged",
    },
    {
      step: "o/parked · core",
      label: "Repo B",
      says: "Parked: its own tests were red before we started",
      tone: "parked",
    },
    {
      step: "o/refused · core",
      label: "Repo C",
      says: "Refused: the patch left 3 fewer tests",
      tone: "refused",
    },
  ] satisfies RehearsalStop[],
} as const;
