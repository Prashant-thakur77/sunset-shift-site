/**
 * Small drawn tallies made from the build journal: the kill soak against its control run, the
 * benchmark's empty grid and the register plate on the build page.
 */
import type { BenchArm, ChaosKill, JournalEntry, PassingPatch } from "../data/model.ts";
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
  <p class="k-out"><span class="k-lamps" aria-hidden="true">${lamps}</span><span class="num">${run.repeated}</span> duplicate ${run.repeated === 1 ? "write" : "writes"}</p>
</div>`;
}

const WHO: Record<string, string> = {
  crew: "the whole crew",
  agent: "one agent",
  tirion: "the Tirion worker",
};

function killTitle(k: ChaosKill): string {
  const step = k.step.split(":").at(-1) ?? k.step;
  const back = k.recoverS === null ? "it did not restart" : `back in ${k.recoverS.toFixed(1)} s`;
  const twice = k.repeated > 0 ? `, ${k.repeated} write sent twice` : "";
  return `Kill ${k.n}: ${WHO[k.target] ?? k.target}, ${k.moment} a write in ${step}; ${back}${twice}`;
}

function csvRow(label: string, kills: readonly ChaosKill[], tone: "ok" | "bad"): string {
  const repeated = kills.reduce((n, k) => n + k.repeated, 0);
  const marks = kills
    .map(
      (k, i) =>
        `<li class="k-mark${k.repeated > 0 ? " k-rep" : ""}" style="--i:${i}"><button type="button" class="k-btn" data-kill="${esc(killTitle(k))}" aria-label="${esc(killTitle(k))}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4 16 16M16 4 4 16"/></svg></button></li>`,
    )
    .join("");
  const lamps = Array.from({ length: repeated }, () => `<i class="k-lamp"></i>`).join("");
  return `<div class="k-row" data-tone="${tone}">
  <p class="label">${label}</p>
  <ol class="k-marks" aria-label="${kills.length} kills, ${repeated} writes sent twice">${marks}</ol>
  <p class="k-out"><span class="k-lamps" aria-hidden="true">${lamps}</span><span class="num">${repeated}</span> duplicate ${repeated === 1 ? "write" : "writes"}</p>
</div>`;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const v = values.toSorted((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? (v[mid] ?? null) : ((v[mid - 1] ?? 0) + (v[mid] ?? 0)) / 2;
}

/**
 * The soak as two rows of kill marks; a red mark is a kill after which a write went out twice.
 * Reads `results/chaos*.csv` when present, otherwise the newest journal entry with the figures.
 */
export function soakTally(
  journal: readonly JournalEntry[],
  soak: readonly ChaosKill[] = [],
  control: readonly ChaosKill[] = [],
): string {
  if (soak.length > 0 && control.length > 0) {
    const times = soak.flatMap((k) => (k.recoverS === null ? [] : [k.recoverS]));
    const med = median(times);
    const max = times.length === 0 ? null : Math.max(...times);
    const seed = soak[0]?.seed;
    const timing =
      med === null || max === null
        ? ""
        : ` Back up in ${med.toFixed(1)} s at the median, ${max.toFixed(1)} s at worst.`;
    return `<figure class="soak" data-reveal>
  ${csvRow("With the journal: GitHub is asked before any resend", soak, "ok")}
  ${csvRow("Control run, asking turned off", control, "bad")}
  <p class="k-detail" aria-live="polite" data-kill-detail>Tap a cross to read which kill it was.</p>
  <figcaption class="label">Each cross is one hard kill (SIGKILL), from seed ${seed ?? "?"}: of the whole crew, one agent or the Tirion worker, before, during or after a write. Tap or hover a cross for its details; with a keyboard, tab to a row and use the arrow keys.${timing} From <code>results/chaos.csv</code> and <code>results/chaos-control.csv</code>.</figcaption>
</figure>`;
  }
  const s = readSoak(journal);
  if (s === null) return "";
  return `<figure class="soak" data-reveal>
  ${killRow("With the journal: GitHub is asked before any resend", s.soak, "ok")}
  ${killRow("Control run, asking turned off", s.control, "bad")}
  <figcaption class="label">Each cross is one hard kill (SIGKILL) of the night controller${s.seed === null ? "" : `, seed ${s.seed}`}. Red lamps count the writes that went out twice. From the build journal, pull request #${s.pr}.</figcaption>
</figure>`;
}

export const BENCH_ARMS = [
  { name: "Recipes alone", does: "The OpenRewrite Java 17 recipes, nothing else." },
  {
    name: "One Tirion run",
    does: "A single coding-agent run on the whole repository, no crew around it.",
  },
  {
    name: "Sunset Shift",
    does: "The full crew: one module at a time, five checks, a person's yes.",
  },
] as const;

/** The benchmark's three arms: each one's minimal-migration score, or "Not run" until it has rows. */
export function benchArms(repos: number, results: readonly BenchArm[] = []): string {
  const rows = BENCH_ARMS.map((a, i) => {
    const r = results[i];
    const state =
      r === undefined || r.repos === 0
        ? `<span class="ba-state label">Not run</span>`
        : `<span class="ba-score"><span class="num">${r.passed}</span><span class="label">of ${r.scored}</span></span>`;
    return `<li class="ba-row"><span class="ba-no num">${i + 1}</span><span class="ba-name">${esc(a.name)}</span><span class="ba-does">${esc(a.does)}${r !== undefined && r.repos > 0 ? `<span class="ba-cost label">Maximal ${r.passedMaximal} of ${r.scored} · $${r.usd.toFixed(2)}</span>` : ""}</span>${state}</li>`;
  }).join("");
  return `<figure class="bench-arms" data-reveal>
  <ol class="ba">${rows}</ol>
  <figcaption class="label">${BENCH_ARMS.length} setups × ${repos} repositories, same checkouts, same time and cost limits. Score: minimal migration, passed.</figcaption>
</figure>`;
}

/** What reading a refused patch by hand showed; a repository without an entry is listed on its own. */
const BY_HAND: Record<string, { name: string; does: string }> = {
  "christophd/simulator-google-sheets": {
    name: "Refused, and right",
    does: "The build is green and no test is lost. On Java 17 the application stops while it starts.",
  },
  "phax/ph-css": {
    name: "Refused, a false alarm",
    does: "Java 17 itself writes a number that is not a number in another way. The refusal says so.",
  },
};

const OUTCOMES = {
  accepted: { name: "Accepted", does: "The checks found nothing against them." },
  not_judged: {
    name: "Not judged",
    does: "Past the 45 minute limit, or the old tests do not run on Java 8.",
  },
} as const;

/** One lamp per patch the benchmark accepts, then a ledger row per result. */
export function passingLedger(patches: readonly PassingPatch[]): string {
  const groups: { key: string; name: string; does: string; list: PassingPatch[] }[] = [];
  const order = { refused: 0, accepted: 1, not_judged: 2 };
  const sorted = patches.toSorted(
    (a, b) => order[a.outcome] - order[b.outcome] || b.repo.localeCompare(a.repo) * -1,
  );
  for (const p of sorted) {
    const key = p.outcome === "refused" ? p.repo : p.outcome;
    const found = groups.find((g) => g.key === key);
    if (found !== undefined) {
      found.list.push(p);
      continue;
    }
    const text =
      p.outcome === "refused"
        ? (BY_HAND[p.repo] ?? { name: "Refused", does: p.reason })
        : OUTCOMES[p.outcome];
    groups.push({ key, ...text, list: [p] });
  }
  const lamps = sorted.map((p) => `<i class="pp-lamp" data-o="${p.outcome}"></i>`).join("");
  const rows = groups
    .map((g) => {
      const repos = [...new Set(g.list.map((p) => p.repo.split("/").at(-1) ?? p.repo))];
      return `<li class="ba-row"><span class="pp-lamp" data-o="${g.list[0]?.outcome ?? ""}" aria-hidden="true"></span><span class="ba-name">${esc(g.name)}</span><span class="ba-does">${esc(g.does)}<span class="pp-repos">${repos.map((r) => `<code>${esc(r)}</code>`).join(" ")}</span></span><span class="ba-score"><span class="num">${g.list.length}</span></span></li>`;
    })
    .join("");
  return `<figure class="bench-arms pp" data-reveal>
  <p class="pp-row" aria-hidden="true">${lamps}</p>
  <ol class="ba">${rows}</ol>
  <figcaption class="label">${patches.length} patches the benchmark counts as passed, from the recipes alone and from one Tirion run. Each lamp is one patch.</figcaption>
</figure>`;
}

export interface Register {
  prs: number;
  gateFailed: number;
  findings: number;
  fixed: number;
  runs: number;
}

/** An enamel register plate: how many pull requests went through the gate, and what it cost them. */
export function registerPlate(r: Register): string {
  const row = (k: string, v: number) =>
    `<div><dt class="label">${k}</dt><dd class="num">${v}</dd></div>`;
  return `<div class="reg-plate">
  <p class="label rg-h">Register of the line</p>
  <p class="rg-big"><span class="num">${r.prs}</span><span class="label">code pull requests through the gate</span></p>
  <dl>${row("Refused by the SonarQube gate first", r.gateFailed)}${row(`Review and gate findings, ${r.fixed} fixed before merge`, r.findings)}${row("Tirion runs, failed ones included", r.runs)}</dl>
</div>`;
}

/** Shows a kill's details under the tally on tap, click, keyboard focus or hover. */
export function wireKills(root: ParentNode = document): void {
  for (const fig of root.querySelectorAll<HTMLElement>(".soak")) {
    const out = fig.querySelector<HTMLElement>("[data-kill-detail]");
    if (out === null) continue;
    const show = (b: HTMLElement) => {
      for (const x of fig.querySelectorAll(".k-btn.on")) x.classList.remove("on");
      b.classList.add("on");
      out.textContent = b.dataset.kill ?? "";
    };
    // One tab stop per row of crosses; the arrow keys move along the row.
    for (const row of fig.querySelectorAll<HTMLElement>(".k-marks")) {
      const btns = [...row.querySelectorAll<HTMLElement>(".k-btn")];
      btns.forEach((b, i) => {
        b.tabIndex = i === 0 ? 0 : -1;
        b.addEventListener("click", () => show(b));
        b.addEventListener("focus", () => show(b));
        b.addEventListener("mouseenter", () => show(b));
        b.addEventListener("keydown", (e) => {
          const step =
            e.key === "ArrowRight" || e.key === "ArrowDown"
              ? 1
              : e.key === "ArrowLeft" || e.key === "ArrowUp"
                ? -1
                : 0;
          const to =
            e.key === "Home" ? 0 : e.key === "End" ? btns.length - 1 : step === 0 ? -1 : i + step;
          const next = btns[to];
          if (next === undefined) return;
          e.preventDefault();
          b.tabIndex = -1;
          next.tabIndex = 0;
          next.focus();
        });
      });
    }
  }
}

const KILL_TARGET: Record<string, string> = {
  crew: "Whole crew",
  agent: "One agent",
  tirion: "Tirion worker",
};

/** The step of a kill in plain words: `o/merged:gatekeeper` becomes `Gatekeeper`. */
function killAt(step: string): string {
  const agent = step.split(":")[1] ?? step;
  return agent.charAt(0).toUpperCase() + agent.slice(1);
}

function ledgerRow(k: ChaosKill, control: boolean): string {
  const back = k.recoverS === null ? "never" : `${k.recoverS.toFixed(1)} s`;
  const twice = k.repeated === 0 ? "0" : `<strong>${k.repeated}</strong>`;
  return `<tr${control ? ' class="kl-ctl"' : ""}${k.repeated > 0 ? ' data-twice=""' : ""}><td class="kl-n">${k.seed}</td><td class="kl-n">${back}</td><td class="kl-n kl-twice">${twice}</td><td>${esc(KILL_TARGET[k.target] ?? k.target)}</td><td>${esc(killAt(k.step))}</td><td>${esc(k.moment)} a write</td></tr>`;
}

/** Every kill of the soak and its control run, one row each, for the Proof page. */
export function killLedger(soak: readonly ChaosKill[], control: readonly ChaosKill[]): string {
  if (soak.length === 0) return "";
  const head = `<thead><tr><th scope="col">Seed</th><th scope="col">Restarted after</th><th scope="col">Sent twice</th><th scope="col">Killed</th><th scope="col">At</th><th scope="col">When</th></tr></thead>`;
  const ctl =
    control.length === 0
      ? ""
      : `<tbody class="kl-ctlbody"><tr><th scope="rowgroup" colspan="6">Control run, with that check turned off</th></tr>${control.map((k) => ledgerRow(k, true)).join("")}</tbody>`;
  return `<figure class="kledger" data-reveal>
  <div class="kl-scroll" tabindex="0" role="region" aria-label="Kill ledger, scrolls sideways"><table>${head}<tbody>${soak.map((k) => ledgerRow(k, false)).join("")}</tbody>${ctl}</table></div>
  <figcaption class="label">One row per hard kill (SIGKILL). "Restarted after" is the time to the restarted crew's first event. From <code>results/chaos.csv</code> and <code>results/chaos-control.csv</code>.</figcaption>
</figure>`;
}
