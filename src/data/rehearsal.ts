/**
 * One run of the judge's kill test, copied from its own files: runs/<epoch>/events.jsonl and
 * chaos-driver/events.jsonl under the run's SUNSET_HOME. Anyone can run it again with the command
 * below; the fixtures, the remote and Tirion are local stand-ins, so no key and no network is used.
 */
export interface RehearsalStop {
  step: string;
  says: string;
  tone: "done" | "cut" | "back" | "ask" | "merged" | "parked" | "refused";
}

export const REHEARSAL = {
  command: "scripts/judge-kill.sh --seed 12",
  /** The soak behind results/chaos.csv: one kill per seed, from 7. */
  soakCommand: "scripts/chaos-soak.sh --kills 20 --seed 7",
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
    { step: "characterize", says: "Old behaviour recorded", tone: "done" },
    { step: "codemod", says: "Recipes applied", tone: "done" },
    { step: "gatekeep", says: "Killed while opening the pull request", tone: "cut" },
    { step: "restart", says: "Same night started again", tone: "back" },
    { step: "reconcile", says: "Asked the remote: already open. Not sent again", tone: "ask" },
    { step: "o/merged · core", says: "Merged once, receipt written", tone: "merged" },
    { step: "o/parked · core", says: "Parked: its own tests were red", tone: "parked" },
    { step: "o/refused · core", says: "Refused: 3 tests fewer", tone: "refused" },
  ] satisfies RehearsalStop[],
} as const;
