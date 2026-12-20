/**
 * Every Tirion run that built the crew, as one strip of bars grouped by day: the height is what
 * the run added to its session's cost, the colour is the model, and a hollow bar is a run that
 * stopped early (a permission prompt, the cap, a lost connection or an error).
 */
import type { TirionRun } from "../data/model.ts";
import { esc } from "./svg.ts";

export type Family = "opus" | "sonnet" | "haiku" | "none";

export const FAMILY_NAME: Record<Family, string> = {
  opus: "Claude Opus 5.5",
  sonnet: "Claude Sonnet 5.5",
  haiku: "Claude Haiku 5.5",
  none: "No model reported",
};

export function family(model: string | null): Family {
  if (model === null) return "none";
  if (model.includes("opus")) return "opus";
  if (model.includes("sonnet")) return "sonnet";
  if (model.includes("haiku")) return "haiku";
  return "none";
}

export interface RunBar {
  run: TirionRun;
  family: Family;
  /** What this run added to its session's estimate, never below zero. */
  usd: number;
  ok: boolean;
}

/** Turns the cumulative session figures into the cost of each run. */
export function runBars(runs: readonly TirionRun[]): RunBar[] {
  const last = new Map<string, number>();
  return runs.map((run) => {
    const before = run.session === "" ? 0 : (last.get(run.session) ?? 0);
    if (run.session !== "") last.set(run.session, Math.max(before, run.sessionUsd));
    return {
      run,
      family: family(run.model),
      usd: Math.max(0, run.sessionUsd - before),
      ok: run.result === "success",
    };
  });
}

export interface RunTotals {
  runs: number;
  sessions: number;
  usd: number;
  byFamily: Record<Family, { runs: number; usd: number }>;
}

export function runTotals(bars: readonly RunBar[]): RunTotals {
  const byFamily: RunTotals["byFamily"] = {
    opus: { runs: 0, usd: 0 },
    sonnet: { runs: 0, usd: 0 },
    haiku: { runs: 0, usd: 0 },
    none: { runs: 0, usd: 0 },
  };
  for (const b of bars) {
    byFamily[b.family].runs++;
    byFamily[b.family].usd += b.usd;
  }
  const sessions = new Set(bars.map((b) => b.run.session).filter((s) => s !== "")).size;
  const usd = bars.reduce((n, b) => n + b.usd, 0);
  return { runs: bars.length, sessions, usd, byFamily };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayLabel(day: string): string {
  const [, m = "1", d = "1"] = day.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ""}`;
}

function days(bars: readonly RunBar[]): [string, RunBar[]][] {
  const out = new Map<string, RunBar[]>();
  for (const b of bars) {
    const day = b.run.finished.slice(0, 10);
    const list = out.get(day) ?? [];
    list.push(b);
    out.set(day, list);
  }
  return [...out.entries()];
}

function barTitle(b: RunBar): string {
  const what = b.ok ? "finished" : `stopped: ${b.run.result.replaceAll("_", " ")}`;
  return `${b.run.finished} UTC · ${b.run.brief} · ${FAMILY_NAME[b.family]} · ${what} · $${b.usd.toFixed(2)}`;
}

function bar(
  b: RunBar,
  x: number,
  base: number,
  bw: number,
  scale: (usd: number) => number,
): string {
  const h = Math.max(3, scale(b.usd));
  const y = base - h;
  const paint = b.ok
    ? `fill="var(--m-${b.family})"`
    : `fill="none" stroke="var(--m-${b.family})" stroke-width="1.2"`;
  const inset = b.ok ? 0 : 0.6;
  return `<rect class="rb" x="${(x + inset).toFixed(1)}" y="${(y + inset).toFixed(1)}" width="${Math.max(0.8, bw - inset * 2).toFixed(1)}" height="${Math.max(1, h - inset * 2).toFixed(1)}" ${paint}><title>${esc(barTitle(b))}</title></rect>`;
}

/** One long strip, days side by side. */
function wideSvg(bars: readonly RunBar[], w: number): string {
  const h = 230;
  const base = 180;
  const top = 20;
  const gap = 28;
  const groups = days(bars);
  // A day with few runs still gets room for its two labels, so they never run into the next day.
  const minW = 150;
  let step = (w - gap * (groups.length - 1)) / bars.length;
  for (let pass = 0; pass < 3; pass += 1) {
    const s = step;
    const narrow = groups.filter(([, list]) => list.length * s < minW);
    const wideBars = bars.length - narrow.reduce((n, [, list]) => n + list.length, 0);
    if (wideBars === 0) break;
    step = (w - gap * (groups.length - 1) - narrow.length * minW) / wideBars;
  }
  const bw = Math.max(1, step * 0.72);
  const max = Math.max(...bars.map((b) => b.usd), 0.01);
  const scale = (usd: number) => Math.sqrt(usd / max) * (base - top);
  let x = 0;
  const parts: string[] = [];
  for (const [day, list] of groups) {
    const x0 = x;
    for (const b of list) {
      parts.push(bar(b, x, base, bw, scale));
      x += step;
    }
    const usd = list.reduce((n, b) => n + b.usd, 0);
    const end = x - step + bw;
    x = Math.max(x, x0 + minW);
    parts.push(
      `<line x1="${x0.toFixed(1)}" x2="${end.toFixed(1)}" y1="${base + 6}" y2="${base + 6}" stroke="var(--line-strong)"/>`,
      `<text x="${x0.toFixed(1)}" y="${base + 26}" class="rs-t rs-day">${dayLabel(day)}</text>`,
      `<text x="${x0.toFixed(1)}" y="${base + 44}" class="rs-t">${list.length} runs · $${usd.toFixed(2)}</text>`,
    );
    x += gap;
  }
  return `<svg class="rs-d" viewBox="0 0 ${w} ${h}" aria-hidden="true">${parts.join("")}</svg>`;
}

/** One row per day, for narrow screens. */
function stackedSvg(bars: readonly RunBar[], w: number): string {
  const groups = days(bars);
  const rowH = 96;
  const inner = 58;
  const most = Math.max(...groups.map(([, l]) => l.length));
  const step = w / most;
  const bw = Math.max(1, step * 0.7);
  const max = Math.max(...bars.map((b) => b.usd), 0.01);
  const scale = (usd: number) => Math.sqrt(usd / max) * inner;
  const parts = groups.map(([day, list], r) => {
    const base = r * rowH + 22 + inner;
    const usd = list.reduce((n, b) => n + b.usd, 0);
    const rects = list.map((b, i) => bar(b, i * step, base, bw, scale)).join("");
    return `<text x="0" y="${r * rowH + 14}" class="rs-t rs-day">${dayLabel(day)} · ${list.length} runs · $${usd.toFixed(2)}</text>${rects}<line x1="0" x2="${w}" y1="${base + 4}" y2="${base + 4}" stroke="var(--line)"/>`;
  });
  return `<svg class="rs-m" viewBox="0 0 ${w} ${groups.length * rowH}" aria-hidden="true">${parts.join("")}</svg>`;
}

/** The strip with its legend and caption; empty when there are no runs. */
export function runStrip(runs: readonly TirionRun[]): string {
  if (runs.length === 0) return "";
  const bars = runBars(runs);
  const t = runTotals(bars);
  const failed = bars.filter((b) => !b.ok).length;
  const legend = (["sonnet", "opus", "haiku", "none"] as const)
    .filter((f) => t.byFamily[f].runs > 0)
    .map(
      (f) =>
        `<li><i class="rs-key" style="--c:var(--m-${f})"></i>${FAMILY_NAME[f]} <span class="num">${t.byFamily[f].runs}</span> runs · $${t.byFamily[f].usd.toFixed(2)}</li>`,
    )
    .join("");
  const summary = `${t.runs} Tirion runs in ${t.sessions} sessions, $${t.usd.toFixed(2)} in all; ${failed} stopped early.`;
  return `<figure class="run-strip" data-reveal>
  <div class="rs-head"><p class="rs-big"><span class="num">${t.runs}</span><span class="label">Tirion runs wrote the crew</span></p>
  <ul class="rs-legend label">${legend}<li><i class="rs-key hollow"></i>Hollow: stopped early</li></ul></div>
  <div class="rs-art" role="img" aria-label="${esc(summary)}">${wideSvg(bars, 1200)}${stackedSvg(bars, 400)}</div>
  <figcaption class="label">One bar per headless Tirion run, in the order it finished (UTC). Height: what the run added to its session's cost estimate, on a square-root scale. Hover a bar for the brief, model and cost. Every row is in <code>docs/tirion-runs.md</code>.</figcaption>
</figure>`;
}
