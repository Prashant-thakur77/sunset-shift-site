/**
 * Small drawn tallies made from the build journal: the kill soak against its control run, the
 * benchmark's empty grid and the register plate on the build page.
 */
import type { JournalEntry } from "../data/model.ts";
import { esc } from "./svg.ts";

export interface SoakRun {
  kills: number;
  repeated: number;
}

export interface Soak {
  pr: number;
  seed: number | null;
  soak: SoakRun;
  control: SoakRun;
}

const num = (text: string, re: RegExp): number | null => {
  const m = re.exec(text);
  return m?.[1] === undefined ? null : Number(m[1]);
};

/** Reads the newest journal entry that has both a Soak row and a Control row. */
export function readSoak(journal: readonly JournalEntry[]): Soak | null {
  for (const e of journal) {
    const s = e.findings.find((f) => f.source === "Soak");
    const c = e.findings.find((f) => f.source === "Control");
    if (s === undefined || c === undefined) continue;
    const run = (f: { finding: string; result: string }): SoakRun | null => {
      const kills = num(f.finding, /(\d+) kills/);
      const repeated = num(f.result, /(\d+) side effects? repeated/);
      return kills === null || repeated === null ? null : { kills, repeated };
    };
    const soak = run(s);
    const control = run(c);
    if (soak === null || control === null) continue;
    return { pr: e.pr, seed: num(s.finding, /seed (\d+)/), soak, control };
  }
  return null;
}

function killRow(label: string, run: SoakRun, tone: "ok" | "bad"): string {
  const marks = Array.from(
    { length: run.kills },
    (_, i) =>
      `<li class="k-mark" style="--i:${i}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4 16 16M16 4 4 16"/></svg></li>`,
  ).join("");
  const lamps = Array.from({ length: run.repeated }, () => `<i class="k-lamp"></i>`).join("");
  return `<div class="k-row" data-tone="${tone}">
  <p class="label">${label}</p>
  <ol class="k-marks" aria-label="${run.kills} kills">${marks}</ol>
  <p class="k-out"><span class="k-lamps" aria-hidden="true">${lamps}</span><span class="num">${run.repeated}</span> ${run.repeated === 1 ? "write" : "writes"} sent twice</p>
</div>`;
}

/** The soak as two rows of kill marks; a red mark is a kill after which a write went out twice. */
export function soakTally(journal: readonly JournalEntry[]): string {
  const s = readSoak(journal);
  if (s === null) return "";
  return `<figure class="soak" data-reveal>
  ${killRow("With the journal and the reconcile step", s.soak, "ok")}
  ${killRow("Control run, reconcile turned off", s.control, "bad")}
  <figcaption class="label">Each cross is one SIGKILL of the night controller${s.seed === null ? "" : `, seed ${s.seed}`}. Red lamps count the writes that went out twice. From the build journal, pull request #${s.pr}.</figcaption>
</figure>`;
}

export const BENCH_ARMS = ["Recipes alone", "One Tirion run", "Sunset Shift"] as const;

/** The benchmark's shape: three arms over the same repositories, every cell still dark. */
export function benchGrid(repos: number): string {
  const cells = Array.from({ length: repos }, (_, i) => `<li style="--i:${i}"></li>`).join("");
  const rows = BENCH_ARMS.map(
    (a) =>
      `<div class="bg-row"><p class="label">${esc(a)}</p><ol class="bg-cells" aria-hidden="true">${cells}</ol></div>`,
  ).join("");
  return `<figure class="bench" data-reveal>
  <div class="bg-rows" role="img" aria-label="${BENCH_ARMS.length} arms by ${repos} repositories, none run yet">${rows}</div>
  <figcaption class="label">${BENCH_ARMS.length * repos} runs, same checkouts, same limits. Lit when scored: green migrated, red not.</figcaption>
</figure>`;
}

export interface Register {
  prs: number;
  gateFailed: number;
  findings: number;
  runs: number;
}

/** An enamel register plate: how many pull requests went through the gate, and what it cost them. */
export function registerPlate(r: Register): string {
  const row = (k: string, v: number) =>
    `<div><dt class="label">${k}</dt><dd class="num">${v}</dd></div>`;
  return `<div class="register">
  <p class="label rg-h">Register of the line</p>
  <p class="rg-big"><span class="num">${r.prs}</span><span class="label">pull requests through the gate</span></p>
  <dl>${row("Refused first", r.gateFailed)}${row("Findings logged", r.findings)}${row("Tirion runs", r.runs)}</dl>
</div>`;
}
