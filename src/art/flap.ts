/**
 * A split-flap departures board for the footer. Rows are rendered at build time from real data;
 * when the board scrolls into view each character flips through the drum before it settles.
 */
import { gsap } from "gsap";
import { esc } from "./svg.ts";

export interface FlapRow {
  time: string;
  dest: string;
  via: string;
  status: string;
  /** Status colour: merged (green), parked (yellow), refused (red) or quiet. */
  tone: "merged" | "parked" | "refused" | "quiet";
}

/**
 * What a flap shows while it turns. Letters never appear mid-flip, so passing characters can
 * never spell a word; the real character shows only on the last step.
 */
const SPIN = "·:-=+#%";

/** The character shown at step `n` of `steps` for a flap settling on `target`. */
export function flapFrame(target: string, n: number, steps: number, seed: number): string {
  if (n >= steps) return target;
  return SPIN[(seed + n) % SPIN.length] ?? "·";
}

function cells(text: string, width: number): string {
  const padded = text.toUpperCase().padEnd(width, " ").slice(0, width);
  return Array.from(
    padded,
    (ch) => `<span class="fl" data-ch="${esc(ch)}">${ch === " " ? "&nbsp;" : esc(ch)}</span>`,
  ).join("");
}

export function flapBoard(rows: readonly FlapRow[]): string {
  const said = rows.map((r) => `${r.time}, ${r.dest}, ${r.via}, ${r.status}.`).join(" ");
  const body = rows
    .map(
      (r) => `<div class="fb-row">
    <span class="fb-c fb-time">${cells(r.time, 5)}</span>
    <span class="fb-c fb-dest">${cells(r.dest, 15)}</span>
    <span class="fb-c fb-via">${cells(r.via, 18)}</span>
    <span class="fb-c fb-st t-${r.tone}">${cells(r.status, 8)}</span>
  </div>`,
    )
    .join("");
  return `<div class="flap" data-flap>
  <div class="fb-head label" aria-hidden="true"><span>Time</span><span>Departure</span><span>Calling at</span><span>Status</span></div>
  <div class="fb-body" aria-hidden="true">${body}</div>
  <p class="sr-only">Departures. ${esc(said)}</p>
</div>`;
}

/** Flips each character through the drum when the board is first seen. */
export function wireFlap(reduced: boolean): void {
  const board = document.querySelector<HTMLElement>("[data-flap]");
  if (board === null || reduced) return;
  const chars = Array.from(board.querySelectorAll<HTMLElement>(".fl"));
  let played = false;
  const play = () => {
    if (played) return;
    played = true;
    chars.forEach((el, i) => {
      const target = el.dataset.ch ?? " ";
      if (target === " ") return;
      const steps = 6 + (i % 9);
      let n = 0;
      const start = window.setTimeout(
        () => {
          const timer = window.setInterval(() => {
            n += 1;
            const ch = flapFrame(target, n, steps, i);
            el.textContent = ch === " " ? "\u00a0" : ch;
            gsap.fromTo(el, { scaleY: 0.6 }, { scaleY: 1, duration: 0.06, ease: "power2.out" });
            if (n >= steps) {
              window.clearInterval(timer);
              el.classList.add("s");
            }
          }, 55);
        },
        (i % 44) * 12,
      );
      void start;
    });
  };
  // Jumped past the board (End key, an anchor): set it at once, with nothing left blank.
  const settle = () => {
    played = true;
    for (const el of chars) {
      const ch = el.dataset.ch ?? " ";
      el.textContent = ch === " " ? "\u00a0" : ch;
      el.classList.add("s");
    }
    delete board.dataset.flipping;
  };
  const io = new IntersectionObserver(
    (entries) => {
      const e = entries[entries.length - 1];
      if (e === undefined) return;
      if (e.isIntersecting) {
        play();
        io.disconnect();
        // The longest character settles within about 1.4 s.
        window.setTimeout(() => delete board.dataset.flipping, 1600);
      } else if (e.boundingClientRect.bottom < 0) {
        settle();
        io.disconnect();
      }
    },
    { threshold: 0.15 },
  );
  // The characters start blank and settle into place.
  board.dataset.flipping = "";
  for (const el of chars) if ((el.dataset.ch ?? " ") !== " ") el.textContent = "\u00a0";
  io.observe(board);
}

/** The hero's three figures are split-flap tiles: each digit runs through the drum and settles. */
export function wireHeroFlaps(reduced: boolean): void {
  if (reduced) return;
  const tiles = [...document.querySelectorAll<HTMLElement>("[data-hp-flap] .hfl")];
  tiles.forEach((el, i) => {
    const target = el.dataset.d ?? "0";
    // A figure never shows a wrong number while it turns: only marks, then the real digit.
    const steps = 5 + ((i * 3) % 4);
    let n = 0;
    el.textContent = "\u00a0";
    window.setTimeout(
      () => {
        const timer = window.setInterval(() => {
          n += 1;
          el.textContent = flapFrame(target, n, steps, i);
          gsap.fromTo(el, { scaleY: 0.55 }, { scaleY: 1, duration: 0.07, ease: "power2.out" });
          if (n >= steps) window.clearInterval(timer);
        }, 60);
      },
      700 + i * 90,
    );
  });
}
