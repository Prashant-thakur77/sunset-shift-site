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

export const GATES = ["SQ", "GT", "OR", "BH"] as const;

/**
 * The board: each module is a numbered section that curves into MAIN past the four gate signals.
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
  const gateGap = Math.max(46, fs * 2.6);
  const lastGate = width - 30;
  const firstGate = lastGate - 3 * gateGap;
  const r = Math.round(fs * 0.6);
  // Narrow boards put the lamp in front of the label; wide boards put it out on the rail.
  const lampFirst = fs > 16;
  const step = Math.min(lampFirst ? 10 : 14, 110 / rows);
  // On narrow boards the curves start only after the longest label, so no rail crosses a name.
  const longest = Math.max(...sections.map((s) => `${s.id} ${s.label}`.length), 0);
  const labelEnd = left + 2 * r + 10 + longest * fs * 0.62 + 40;
  const join0 = lampFirst
    ? Math.max(firstGate - 80 - rows * step, labelEnd + 70)
    : firstGate - 80 - rows * step;
  const lampX = lampFirst ? left + r : Math.min(Math.round(fs * 21), join0 - 60);
  const labelX = lampFirst ? left + 2 * r + 10 : left;
  const parts: string[] = [];
  sections.forEach((s, i) => {
    const y = top + i * rowH;
    const join = join0 + i * step;
    const dim = s.state === "queued" ? "var(--line-strong)" : "var(--text)";
    parts.push(
      `<g class="sec" data-state="${s.state}"${s.key === undefined ? "" : ` data-key="${esc(s.key)}"`}>
  <path class="rail" pathLength="1" d="M${left} ${y} H${join - 70} C${join - 20} ${y} ${join} ${mainY - 6} ${join + 50} ${mainY}" fill="none" stroke="${dim}" stroke-width="2.5" stroke-opacity="${s.state === "queued" ? 1 : 0.85}"/>
  <text x="${labelX}" y="${lampFirst ? y - r - 6 : y - 9}" font-family="var(--mono)" font-size="${fs}" fill="var(--quiet)">${esc(s.id)} ${esc(s.label)}</text>
  <circle class="lamp-c" cx="${lampX}" cy="${y}" r="${r}" fill="${LAMP[s.state]}" stroke="${s.state === "queued" ? "var(--quiet)" : "none"}" stroke-width="1.5"/>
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
  return `<svg class="board ${opts.cls ?? ""}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Track board: ${sections.length} modules on their way into main past four gates">
  ${parts.join("")}
  <line class="rail main" pathLength="1" x1="${left}" y1="${mainY}" x2="${width - 8}" y2="${mainY}" stroke="var(--text)" stroke-width="5"/>
  <text x="${left}" y="${mainY + 34 + (fs - 12)}" font-family="var(--mono)" font-size="${fs}" fill="var(--text)">MAIN</text>
  ${gates}
</svg>`;
}
