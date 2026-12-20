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

const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-→·";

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
      const end = DRUM.indexOf(target);
      const steps = 6 + (i % 9);
      let n = 0;
      const start = window.setTimeout(
        () => {
          const timer = window.setInterval(() => {
            n += 1;
            const idx = n >= steps ? end : (end - steps + n + DRUM.length * 4) % DRUM.length;
            const ch = DRUM[idx] ?? target;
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
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        play();
        io.disconnect();
      }
    },
    { threshold: 0.4 },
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
    const target = Number(el.dataset.d ?? "0");
    const steps = 8 + ((i * 3) % 7);
    let n = 0;
    el.textContent = "0";
    window.setTimeout(
      () => {
        const timer = window.setInterval(() => {
          n += 1;
          el.textContent = String(n >= steps ? target : (target - steps + n + 40) % 10);
          gsap.fromTo(el, { scaleY: 0.55 }, { scaleY: 1, duration: 0.07, ease: "power2.out" });
          if (n >= steps) window.clearInterval(timer);
        }, 60);
      },
      700 + i * 90,
    );
  });
}
