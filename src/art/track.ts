import { esc } from "./svg.ts";

export interface Section {
  id: string;
  label: string;
  state: "merged" | "refused" | "parked" | "skipped" | "running" | "queued";
  /** `repo/module`, so a replay can find the section a log line belongs to. */
  key?: string;
}

const LAMP: Record<Section["state"], string> = {
  merged: "var(--merged)",
  refused: "var(--refused)",
  parked: "var(--parked)",
  running: "var(--amber)",
  skipped: "var(--quiet)",
  queued: "none",
};

export const GATES = ["SQ", "GT", "OR", "BH", "RG"] as const;

/**
 * The board: each module is a numbered siding that runs straight to a ladder, and the ladder drops into
 * MAIN at 45 degrees (steeper on narrow boards) before the five gate signals, as a track diagram draws it.
 * Lines carry `pathLength=1` so they can be drawn in with a dash offset.
 */
export function board(
  sections: Section[],
  width = 720,
  opts: { fontSize?: number; rowH?: number; cls?: string } = {},
): string {
  const fs = opts.fontSize ?? 12;
  const rows = Math.max(sections.length, 1);
  const rowH = opts.rowH ?? 38;
  const top = 34;
  const mainY = top + rows * rowH + 40;
  const height = mainY + 64 + (fs - 12);
  const left = 8;
  const gateGap = Math.max(46, fs * 2.2);
  const lastGate = width - 30;
  const firstGate = lastGate - (GATES.length - 1) * gateGap;
  const r = Math.round(fs * (fs > 16 ? 0.45 : 0.6));
  // Narrow boards set each label above its rail; wide boards set it on the rail's line.
  const lampFirst = fs > 16;
  const longest = Math.max(...sections.map((s) => `${s.id} ${s.label}`.length), 0);
  const labelEnd = left + longest * fs * 0.74 + (lampFirst ? 24 : 40);
  // The ladder: one straight line from the top siding down to MAIN. 45 degrees where it fits.
  const y0 = top;
  const drop = mainY - y0;
  const ladderEnd = firstGate - 40;
  const slope = Math.min(1, Math.max(0.12, (ladderEnd - labelEnd - 30) / drop));
  const ladderX = ladderEnd - drop * slope;
  const at = (y: number) => ladderX + (y - y0) * slope;
  // Narrow boards set the label above its rail, so the lamp can sit on the rail at the turnout.
  const lampXFor = (y: number, text: string) =>
    lampFirst
      ? Math.round(Math.max(at(y) - 2 * r - 14, left + text.length * fs * 0.74 + r + 8))
      : Math.round(Math.min(labelEnd + 10, ladderX - 30));
  const labelX = left;
  // Each siding turns into the ladder on a short curve, as a turnout is drawn.
  const len = Math.hypot(slope, 1);
  const bend = Math.min(26, rowH * 0.7);
  const railPath = (y: number) => {
    const cx = at(y);
    const ex = cx + (bend * slope) / len;
    const ey = y + bend / len;
    return `M${left} ${y} H${(cx - bend).toFixed(1)} Q${cx.toFixed(1)} ${y} ${ex.toFixed(1)} ${ey.toFixed(1)} L${ladderEnd} ${mainY}`;
  };
  const parts: string[] = [];
  sections.forEach((s, i) => {
    const y = top + i * rowH;
    const dim = s.state === "queued" ? "var(--line-strong)" : "var(--text)";
    parts.push(
      `<g class="sec" data-state="${s.state}"${s.key === undefined ? "" : ` data-key="${esc(s.key)}"`}>
  <path class="rail" pathLength="1" d="${railPath(y)}" fill="none" stroke="${dim}" stroke-width="2.5" stroke-opacity="${s.state === "queued" ? 1 : 0.85}"/>
  <text x="${labelX}" y="${lampFirst ? y - r - 9 : y - 9}" font-family="var(--mono)" font-size="${fs}" fill="var(--quiet)">${esc(s.id)} ${esc(s.label)}</text>
  <circle class="lamp-c" cx="${lampXFor(y, `${s.id} ${s.label}`)}" cy="${y}" r="${r}" fill="${LAMP[s.state]}" stroke="${s.state === "queued" ? "var(--quiet)" : "none"}" stroke-width="1.5"/>
</g>`,
    );
  });
  // Gate lamps show green only once something has passed them; until then they are unlit.
  const passed = sections.some((s) => s.state === "merged");
  const gateLamp = passed
    ? `fill="var(--merged)"`
    : `fill="var(--inset)" stroke="var(--quiet)" stroke-width="1.5"`;
  const gates = GATES.map((g, i) => {
    const x = firstGate + i * gateGap;
    return `<g class="gate"><line x1="${x}" y1="${mainY - 34}" x2="${x}" y2="${mainY - 8}" stroke="var(--text)" stroke-width="2"/>
  <circle class="gate-lamp" cx="${x}" cy="${mainY - 42}" r="8" ${gateLamp}/>
  <text x="${x}" y="${mainY + 34 + (fs - 12)}" text-anchor="middle" font-family="var(--mono)" font-size="${fs}" fill="var(--quiet)">${g}</text></g>`;
  }).join("");
  return `<svg class="board ${opts.cls ?? ""}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Track board: ${sections.length} modules on their way into main past five gates">
  ${parts.join("")}
  <line class="rail main" pathLength="1" x1="${left}" y1="${mainY}" x2="${width - 8}" y2="${mainY}" stroke="var(--text)" stroke-width="5"/>
  <text x="${left}" y="${mainY + 34 + (fs - 12)}" font-family="var(--mono)" font-size="${fs}" fill="var(--text)">MAIN</text>
  ${gates}
</svg>`;
}
