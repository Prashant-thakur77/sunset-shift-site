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
  opts: { fontSize?: number; rowH?: number; cls?: string; sun?: boolean } = {},
): string {
  const fs = opts.fontSize ?? 12;
  const rows = Math.max(sections.length, 1);
  const rowH = opts.rowH ?? 38;
  const top = 34;
  const mainY = top + rows * rowH + 40;
  const height = mainY + 64 + (fs - 12);
  const left = 8;
  const gateGap = Math.max(46, fs * 2.2);
  // The gates stand on the approach; MAIN begins only after the last one, so nothing reaches MAIN unchecked.
  const mainLen = fs > 16 ? fs * 3.4 : Math.max(70, fs * 5.5);
  const lastGate = width - 8 - mainLen - 18;
  const firstGate = lastGate - (GATES.length - 1) * gateGap;
  const mainX = lastGate + 18;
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
  // A module that ended without merging never joins MAIN: its siding stops at a buffer.
  const stopped = (st: Section["state"]) => st === "refused" || st === "parked" || st === "skipped";
  const bufferX = (y: number) => at(y) - bend - 10;
  const parts: string[] = [];
  const stops: string[] = [];
  sections.forEach((s, i) => {
    const y = top + i * rowH;
    const dim = s.state === "queued" ? "var(--line-strong)" : "var(--text)";
    const end = stopped(s.state);
    const d = end ? `M${left} ${y} H${bufferX(y).toFixed(1)}` : railPath(y);
    const lampX = end
      ? Math.min(lampXFor(y, `${s.id} ${s.label}`), Math.round(bufferX(y) - r - 12))
      : lampXFor(y, `${s.id} ${s.label}`);
    const buffer = end
      ? `<path class="buffer-stop" d="M${bufferX(y).toFixed(1)} ${y - 9} V${y + 9} M${(bufferX(y) + 5).toFixed(1)} ${y - 6} V${y + 6}" stroke="${LAMP[s.state]}" stroke-width="3.5" stroke-linecap="round"/>`
      : "";
    // The path a replay token runs on a siding that ends at a buffer: it halts just short of the stop.
    if (end)
      stops.push(
        `<path class="travel-stop" data-state="${s.state}" d="M${left} ${y} H${(bufferX(y) - Math.round(fs * 0.55) - 4).toFixed(1)}" fill="none" stroke="none"/>`,
      );
    parts.push(
      `<g class="sec" data-state="${s.state}"${s.key === undefined ? "" : ` data-key="${esc(s.key)}"`}>
  <path class="rail" pathLength="1" d="${d}" fill="none" stroke="${dim}" stroke-width="2.5" stroke-opacity="${s.state === "queued" ? 1 : 0.85}"/>${buffer}
  <text x="${labelX}" y="${lampFirst ? y - r - 9 : y - 9}" font-family="var(--mono)" font-size="${fs}" fill="var(--quiet)">${esc(s.id)} ${esc(s.label)}</text>
  <circle class="lamp-c" cx="${lampX}" cy="${y}" r="${r}" fill="${LAMP[s.state]}" stroke="${s.state === "queued" ? "var(--quiet)" : "none"}" stroke-width="1.5"/>
</g>`,
    );
  });
  const firstMerged = sections.findIndex((s) => s.state === "merged");
  const travel =
    firstMerged < 0
      ? ""
      : `<path class="travel" data-r="${Math.round(fs * 0.55)}" d="${railPath(top + firstMerged * rowH)} H${width - 8}" fill="none" stroke="none"/>`;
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
  // The sun just under MAIN, behind the gate signals: the line is the horizon the night ends on.
  const id = `sun-${opts.cls ?? "b"}`;
  const sunX = (firstGate + lastGate) / 2;
  const sunR = Math.min(78, (lastGate - firstGate) * 0.42);
  const sun =
    opts.sun === true
      ? `<defs><radialGradient id="${id}-g" cx="0.5" cy="1" r="0.5"><stop offset="0" stop-color="var(--sun)" stop-opacity="0.55"/><stop offset="0.45" stop-color="var(--sun)" stop-opacity="0.16"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/></radialGradient><clipPath id="${id}-c"><rect x="0" y="0" width="${width}" height="${mainY}"/></clipPath></defs>
  <g class="sun" clip-path="url(#${id}-c)" aria-hidden="true"><rect x="${(sunX - sunR * 3.4).toFixed(1)}" y="${(mainY - sunR * 3.4).toFixed(1)}" width="${(sunR * 6.8).toFixed(1)}" height="${(sunR * 3.4).toFixed(1)}" fill="url(#${id}-g)"/><circle class="sun-disc" cx="${sunX.toFixed(1)}" cy="${(mainY + sunR * 0.38).toFixed(1)}" r="${sunR.toFixed(1)}" fill="var(--sun)"/></g>`
      : "";
  return `<svg class="board ${opts.cls ?? ""}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Track board: ${sections.length} modules; each must pass five gates before it reaches main">
  ${sun}
  ${parts.join("")}
  <line class="rail approach" pathLength="1" x1="${ladderEnd}" y1="${mainY}" x2="${mainX}" y2="${mainY}" stroke="var(--text)" stroke-width="2.5" stroke-opacity="0.85"/>
  <line class="rail main" pathLength="1" x1="${mainX}" y1="${mainY}" x2="${width - 8}" y2="${mainY}" stroke="var(--text)" stroke-width="6"/>
  <text class="main-t" x="${width - 8}" y="${mainY + 34 + (fs - 12)}" text-anchor="end" font-family="var(--mono)" font-size="${fs}" font-weight="700" fill="var(--text)">MAIN</text>
  ${travel}${stops.join("")}
  ${gates}
</svg>`;
}

/** A siding's label: a Maven `group:artifact` shows its artifact, cut to `max` characters. */
export function sidingLabel(module: string, max = 20): string {
  const name = module.split(":").pop() ?? module;
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}
