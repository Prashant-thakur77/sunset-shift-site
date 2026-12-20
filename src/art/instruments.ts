/**
 * Signal-box instruments, one per inner page. Each is drawn in code with the same line and plate
 * rules as the lever and the track board, and each shows something real or does something.
 */
import { gsap } from "gsap";
import { esc } from "./svg.ts";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const f1 = (n: number) => n.toFixed(1);

/** A point at radius `r` from (cx, cy), `deg` degrees clockwise from straight up. */
function at(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

/** An arc band from `a0` to `a1` degrees (clockwise from up) between radii r0 and r1. */
function band(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const [x0, y0] = at(cx, cy, r1, a0);
  const [x1, y1] = at(cx, cy, r1, a1);
  const [x2, y2] = at(cx, cy, r0, a1);
  const [x3, y3] = at(cx, cy, r0, a0);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${f1(x0)} ${f1(y0)} A${r1} ${r1} 0 ${large} 1 ${f1(x1)} ${f1(y1)} L${f1(x2)} ${f1(y2)} A${r0} ${r0} 0 ${large} 0 ${f1(x3)} ${f1(y3)}Z`;
}

/* ---------- Block instrument (How a night runs) ---------- */

/** The three states of the block instrument, and which hand-off each stands for. */
export const BLOCK_STATES = [
  {
    key: "blocked",
    plate: "Line blocked",
    deg: -48,
    says: "Line blocked. The Dispatcher holds every module until the one before it has finished.",
  },
  {
    key: "clear",
    plate: "Line clear",
    deg: 0,
    says: "Line clear. The Dispatcher offers the next module and the Characterizer accepts it.",
  },
  {
    key: "train",
    plate: "Train on line",
    deg: 48,
    says: "Train on line. The module is out with Codemod and the Migrator; nothing else may enter.",
  },
] as const;

export function blockInstrument(): string {
  const cx = 150;
  const cy = 150;
  const sectors = BLOCK_STATES.map((s, i) => {
    const fill = ["var(--plate-red)", "var(--plate-green)", "var(--amber)"][i];
    const [lx, ly] = at(cx, cy, 82, s.deg);
    return `<path d="${band(cx, cy, 68, 98, s.deg - 23, s.deg + 23)}" fill="${fill}" opacity="0.9"/>
    <text x="${f1(lx)}" y="${f1(ly + 4)}" class="bi-t${i === 2 ? " on-amber" : ""}" text-anchor="middle" transform="rotate(${s.deg} ${f1(lx)} ${f1(ly)})">${esc(s.key)}</text>`;
  }).join("");
  return `<div class="instr block-i" data-block>
  <svg viewBox="0 0 300 330" class="instr-svg" role="img" aria-label="Block instrument, needle at line blocked">
    <rect x="22" y="14" width="256" height="300" rx="14" class="i-case"/>
    <circle cx="${cx}" cy="${cy}" r="112" class="i-rim"/>
    <circle cx="${cx}" cy="${cy}" r="104" class="i-face"/>
    ${sectors}
    <text x="${cx}" y="${cy + 44}" class="bi-name" text-anchor="middle">ONE AT A TIME</text>
    <g class="bi-needle" transform="rotate(${BLOCK_STATES[0].deg} ${cx} ${cy})">
      <path d="M${cx - 4} ${cy} L${cx} ${cy - 64} L${cx + 4} ${cy}Z" class="i-needle"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="9" class="i-hub"/>
    <rect x="70" y="274" width="160" height="28" rx="4" class="i-plate"/>
    <text x="150" y="293" class="bi-plate" text-anchor="middle" data-block-plate>LINE BLOCKED</text>
  </svg>
  <button type="button" class="btn bell" data-bell><span class="bell-dot" aria-hidden="true"></span> Ring the bell</button>
  <p class="label instr-cap" role="status" aria-live="polite" data-block-say>${esc(BLOCK_STATES[0].says)}</p>
</div>`;
}

export function wireBlock(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-block]")) {
    const needle = el.querySelector<SVGGElement>(".bi-needle");
    const plate = el.querySelector<SVGTextElement>("[data-block-plate]");
    const say = el.querySelector<HTMLElement>("[data-block-say]");
    const svg = el.querySelector("svg");
    const bell = el.querySelector<HTMLButtonElement>("[data-bell]");
    let i = 0;
    bell?.addEventListener("click", () => {
      i = (i + 1) % BLOCK_STATES.length;
      const s = BLOCK_STATES[i];
      if (s === undefined || needle === null) return;
      if (reduced()) gsap.set(needle, { rotation: s.deg, svgOrigin: "150 150" });
      else {
        gsap.to(needle, {
          rotation: s.deg,
          svgOrigin: "150 150",
          duration: 0.5,
          ease: "back.out(2.2)",
        });
        gsap.fromTo(
          bell.querySelector(".bell-dot"),
          { scale: 1.8 },
          { scale: 1, duration: 0.4, ease: "power3.out" },
        );
      }
      if (plate !== null) plate.textContent = s.plate.toUpperCase();
      if (say !== null) say.textContent = s.says;
      svg?.setAttribute("aria-label", `Block instrument, needle at ${s.plate.toLowerCase()}`);
    });
  }
}

/* ---------- Coverage gauge (Proof) ---------- */

const G_MIN = 60;
const G_MAX = 100;
const gDeg = (v: number) =>
  -120 + ((Math.min(G_MAX, Math.max(G_MIN, v)) - G_MIN) / (G_MAX - G_MIN)) * 240;

/** A pressure gauge: the lowest coverage on new code at any merge, against the 80% gate. */
export function coverageGauge(min: number | null, prs: number): string {
  const cx = 150;
  const cy = 150;
  const ticks = [];
  for (let v = G_MIN; v <= G_MAX; v += 5) {
    const d = gDeg(v);
    const [x0, y0] = at(cx, cy, 96, d);
    const [x1, y1] = at(cx, cy, v % 10 === 0 ? 82 : 88, d);
    ticks.push(
      `<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}" class="i-tick"/>`,
    );
    if (v % 10 === 0) {
      const [tx, ty] = at(cx, cy, 68, d);
      ticks.push(
        `<text x="${f1(tx)}" y="${f1(ty + 4)}" class="g-n" text-anchor="middle">${v}</text>`,
      );
    }
  }
  const deg = min === null ? -120 : gDeg(min);
  const value = min === null ? "–" : `${min.toFixed(1)}%`;
  return `<div class="instr gauge" data-gauge data-deg="${f1(deg)}">
  <svg viewBox="0 0 300 300" class="instr-svg" role="img" aria-label="Gauge: lowest coverage on new code at any merge, ${esc(value)}, against the 80 percent gate">
    <circle cx="${cx}" cy="${cy}" r="124" class="i-rim"/>
    <circle cx="${cx}" cy="${cy}" r="114" class="i-face"/>
    <path d="${band(cx, cy, 98, 106, -120, gDeg(80))}" fill="var(--plate-red)"/>
    <path d="${band(cx, cy, 98, 106, gDeg(80), 120)}" fill="var(--plate-green)"/>
    ${ticks.join("")}
    <text x="${cx}" y="${cy + 65}" class="g-v" text-anchor="middle">${esc(value)}</text>
    <text x="${cx}" y="${cy + 82}" class="g-u" text-anchor="middle">LOWEST</text>
    <text x="${cx}" y="${cy + 97}" class="g-u" text-anchor="middle">AT MERGE</text>
    <g class="g-needle" transform="rotate(${f1(deg)} ${cx} ${cy})">
      <path d="M${cx - 3.5} ${cy + 14} L${cx} ${cy - 96} L${cx + 3.5} ${cy + 14}Z" class="i-needle"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="10" class="i-hub"/>
  </svg>
  <p class="label instr-cap">Coverage on new code, ${prs} pull requests. Red is below the 80% gate.</p>
</div>`;
}

export function wireGauge(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-gauge]")) {
    const needle = el.querySelector(".g-needle");
    const deg = Number(el.dataset.deg ?? "-120");
    if (needle === null || reduced()) continue;
    gsap.fromTo(
      needle,
      { rotation: -120, svgOrigin: "150 150" },
      {
        rotation: deg,
        svgOrigin: "150 150",
        duration: 1.6,
        ease: "elastic.out(1, 0.45)",
        scrollTrigger: { trigger: el, start: "top 80%", once: true },
      },
    );
  }
}

/* ---------- Station clock (Watch a night) ---------- */

/** The hour hand goes round once a day: a 24-hour dial, so the night window has one place on it. */
const hDeg = (h: number, m: number) => ((h % 24) + m / 60) * 15;

/** A station clock with the night window shaded; the hands are set by `wireStationClock`. */
export function stationClock(start: string, end: string, tz: string): string {
  const cx = 150;
  const cy = 150;
  const [sh = 22, sm = 0] = start.split(":").map(Number);
  const [eh = 5, em = 0] = end.split(":").map(Number);
  const a0 = hDeg(sh, sm);
  let a1 = hDeg(eh, em);
  const span = (((eh * 60 + em - (sh * 60 + sm)) % 1440) + 1440) % 1440;
  if (a1 <= a0) a1 += 360;
  const marks = [];
  for (let i = 0; i < 60; i++) {
    const d = i * 6;
    const big = i % 5 === 0;
    // Dots, not bars: hour dots and minute pips, like the enamel dial of a signal box repeater.
    const [x, y] = at(cx, cy, big ? 100 : 104, d);
    marks.push(
      `<circle cx="${f1(x)}" cy="${f1(y)}" r="${big ? 5 : 1.6}" class="${big ? "c-h" : "c-m"}"/>`,
    );
  }
  const shade = span === 0 ? "" : `<path d="${band(cx, cy, 60, 88, a0, a1)}" class="c-night"/>`;
  // Four hours numbered on the 24-hour ring, inside the band.
  const hours = [0, 6, 12, 18]
    .map((h) => {
      const [x, y] = at(cx, cy, 46, h * 15);
      return `<text x="${f1(x)}" y="${f1(y + 4.5)}" class="c-w c-hn c-halo" text-anchor="middle">${String(h).padStart(2, "0")}</text>`;
    })
    .join("");
  return `<div class="instr sclock" data-sclock data-tz="${esc(tz)}">
  <svg viewBox="0 0 300 300" class="instr-svg" role="img" aria-label="Station clock with a 24-hour hour hand. The shaded arc is the night window, ${esc(start)} to ${esc(end)} ${esc(tz)}.">
    <circle cx="${cx}" cy="${cy}" r="128" class="i-rim"/>
    <circle cx="${cx}" cy="${cy}" r="118" class="i-face"/>
    ${shade}
    ${marks.join("")}
    <g class="c-hh"><path d="M${cx - 7} ${cy + 14} L${cx - 2.5} ${cy - 30} L${cx} ${cy - 36} L${cx + 2.5} ${cy - 30} L${cx + 7} ${cy + 14} Z" class="c-hand"/></g>
    <g class="c-mh"><path d="M${cx - 5.5} ${cy + 16} L${cx - 1.8} ${cy - 96} L${cx} ${cy - 102} L${cx + 1.8} ${cy - 96} L${cx + 5.5} ${cy + 16} Z" class="c-hand"/></g>
    <g class="c-sh"><line x1="${cx}" y1="${cy + 18}" x2="${cx}" y2="${cy - 92}" class="c-sec"/></g>
    ${hours}
    <text x="${cx}" y="${cy + 30}" class="c-tz c-halo" text-anchor="middle">${esc(tz)}</text>
    <circle cx="${cx}" cy="${cy}" r="6" class="i-hub"/>
  </svg>
  <p class="label instr-cap"><span class="c-key" aria-hidden="true"></span>24-hour dial. Shaded: the night, ${esc(start)} to ${esc(end)} ${esc(tz)}.<br><span data-sclock-say></span></p>
</div>`;
}

/** Time of day in the clock's zone; falls back to UTC for a zone the browser does not know. */
function zoned(tz: string): { h: number; m: number; s: number } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(now);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
    return { h: get("hour"), m: get("minute"), s: get("second") };
  } catch {
    return { h: now.getUTCHours(), m: now.getUTCMinutes(), s: now.getUTCSeconds() };
  }
}

export function wireStationClock(
  root: ParentNode = document,
  start = "22:00",
  end = "05:00",
): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-sclock]")) {
    const tz = el.dataset.tz ?? "UTC";
    const hh = el.querySelector(".c-hh");
    const mh = el.querySelector(".c-mh");
    const sh = el.querySelector(".c-sh");
    const say = el.querySelector<HTMLElement>("[data-sclock-say]");
    const toMin = (v: string) => {
      const [h = 0, m = 0] = v.split(":").map(Number);
      return h * 60 + m;
    };
    const s0 = toMin(start);
    const e0 = toMin(end);
    let lastSay = "";
    const tick = () => {
      const t = zoned(tz);
      gsap.set(hh, { rotation: hDeg(t.h, t.m), svgOrigin: "150 150" });
      gsap.set(mh, { rotation: t.m * 6 + t.s / 10, svgOrigin: "150 150" });
      // Station clock: the second hand sweeps round in 58 s, then waits at the top.
      const sweep = Math.min(t.s, 58) * (360 / 58);
      if (reduced() || t.s === 0)
        gsap.set(sh, { rotation: sweep, svgOrigin: "150 150", overwrite: true });
      else
        gsap.to(sh, {
          rotation: sweep,
          svgOrigin: "150 150",
          duration: 0.95,
          ease: "none",
          overwrite: true,
        });
      const now = t.h * 60 + t.m;
      const inNight = s0 > e0 ? now >= s0 || now < e0 : now >= s0 && now < e0;
      const left = ((((inNight ? e0 : s0) - now) % 1440) + 1440) % 1440;
      const text = inNight
        ? `The crew is on shift. ${Math.floor(left / 60)} h ${left % 60} min until it clocks off.`
        : `Off shift. The next night starts in ${Math.floor(left / 60)} h ${left % 60} min (${tz}).`;
      if (say !== null && text !== lastSay) {
        say.textContent = text;
        lastSay = text;
      }
    };
    tick();
    window.setInterval(tick, 1000);
  }
}

/* ---------- Single-line token (Run it) ---------- */

/** A brass single-line token: taking it copies the kill test command. */
export function lineToken(command: string): string {
  const cx = 150;
  const cy = 150;
  const notches = [0, 90, 180, 270]
    .map((d) => {
      const [x, y] = at(cx, cy, 112, d + 45);
      return `<circle cx="${f1(x)}" cy="${f1(y)}" r="9" class="t-hole"/>`;
    })
    .join("");
  return `<div class="instr token" data-token data-cmd="${esc(command)}">
  <button type="button" class="token-btn" aria-describedby="token-say">
    <svg viewBox="0 0 300 300" class="instr-svg" aria-hidden="true">
      <circle cx="${cx}" cy="${cy}" r="128" class="t-disc"/>
      <circle cx="${cx}" cy="${cy}" r="104" class="t-ring"/>
      ${notches}
      <path d="M${cx - 50} ${cy - 30} h100 v12 h-100z" class="t-slot"/>
      <text x="${cx}" y="${cy - 52}" class="t-t" text-anchor="middle">SUNSET SHIFT</text>
      <text x="${cx}" y="${cy + 18}" class="t-big" text-anchor="middle">NIGHT</text>
      <text x="${cx}" y="${cy + 46}" class="t-t" text-anchor="middle">ONE CREW ON THE LINE</text>
      <text x="${cx}" y="${cy + 80}" class="t-n" text-anchor="middle">No 1</text>
    </svg>
    <span class="sr-only">Take the token: copy the command that runs the kill test</span>
  </button>
  <p class="label instr-cap" id="token-say" role="status" aria-live="polite" data-token-say>Take the token: it copies the kill test, which needs no keys.</p>
</div>`;
}

export function wireToken(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-token]")) {
    const btn = el.querySelector<HTMLButtonElement>(".token-btn");
    const say = el.querySelector<HTMLElement>("[data-token-say]");
    const cmd = el.dataset.cmd ?? "";
    btn?.addEventListener("click", async () => {
      let ok = true;
      try {
        await navigator.clipboard.writeText(cmd);
      } catch {
        ok = false;
      }
      if (say !== null) {
        // The command keeps its own case: shell commands are case-sensitive.
        const code = document.createElement("code");
        code.className = "say-cmd";
        code.textContent = cmd;
        say.replaceChildren(ok ? "Token taken. Copied: " : "Copy this yourself: ", code);
      }
      if (!reduced())
        gsap.fromTo(
          btn.querySelector("svg"),
          { rotation: 0, y: 0 },
          { rotation: 360, y: 0, transformOrigin: "50% 50%", duration: 0.9, ease: "power3.inOut" },
        );
    });
  }
}
