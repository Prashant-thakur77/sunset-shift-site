/**
 * One merged module as a punched time card: every station it passed, when, what it found and how
 * long it took, with a strip below that shows where the minutes went. Read from the night's log.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Migration, Punch } from "../data/model.ts";
import { stamp } from "./stamp.ts";
import { esc } from "./svg.ts";

/** `348` as `5 min 48 s`. */
export function took(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h} h ${m} min`;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}

const secondsBetween = (a: Punch, b: Punch) =>
  Math.max(0, Math.round((Date.parse(b.at) - Date.parse(a.at)) / 1000));

export interface Leg {
  label: string;
  seconds: number;
  who: "crew" | "gates" | "person";
}

const WHO: Record<string, Leg["who"]> = {
  "Pull request": "gates",
  Gitar: "gates",
  SonarQube: "gates",
  "Sent back": "gates",
  "Release gate": "gates",
  "A person": "person",
};

/** The time between punches, given to the station that ended it and summed by who was at work. */
export function legs(punches: readonly Punch[]): Leg[] {
  const sum = { crew: 0, gates: 0, person: 0 };
  for (const [i, p] of punches.entries()) {
    const before = punches[i - 1];
    if (before === undefined) continue;
    const asked = p.station === "A person" && before.station !== "A person";
    sum[asked ? "gates" : (WHO[p.station] ?? "crew")] += secondsBetween(before, p);
  }
  const all: Leg[] = [
    { label: "The crew works", seconds: sum.crew, who: "crew" },
    { label: "SonarQube, Gitar and the release gate", seconds: sum.gates, who: "gates" },
    { label: "Waiting for a person", seconds: sum.person, who: "person" },
  ];
  return all.filter((l) => l.seconds > 0);
}

export function totalSeconds(m: Migration): number {
  const first = m.punches[0];
  const last = m.punches.at(-1);
  return first === undefined || last === undefined ? 0 : secondsBetween(first, last);
}

function row(p: Punch): string {
  return `<li class="tc-row" data-tone="${p.tone}" data-punch>
    <time class="tc-at" datetime="${esc(p.at)}">${esc(p.at.slice(11, 19))}</time>
    <span class="tc-hole" aria-hidden="true"></span>
    <p class="tc-say"><b>${esc(p.station)}</b> <span>${esc(p.line)}</span></p>
    <span class="tc-took">${p.seconds === null || p.seconds === 0 ? "" : esc(took(p.seconds))}</span>
  </li>`;
}

export function timeCard(m: Migration): string {
  const name = m.repo.split("/").at(-1) ?? m.repo;
  const strip = legs(m.punches);
  const bars = strip
    .map((l) => `<i class="tc-leg" data-who="${l.who}" style="flex-grow:${l.seconds}"></i>`)
    .join("");
  const key = strip
    .map(
      (l) =>
        `<li data-who="${l.who}"><span>${esc(l.label)}</span><b class="tab">${esc(took(l.seconds))}</b></li>`,
    )
    .join("");
  return `<figure class="tc" data-timecard>
  <span class="tc-clip" aria-hidden="true"></span>
  <figcaption class="tc-head">
    <span class="plate-t">Time card</span>
    <a class="link" href="https://github.com/${esc(m.repo)}/pull/${m.pullRequest}">${esc(name)} #${m.pullRequest}</a>
    <span class="tc-night">Night of ${esc(m.epoch)}, UTC</span>
  </figcaption>
  <div class="tc-rows"><span class="tc-rail" aria-hidden="true"><i data-tc-fill></i></span><ol>${m.punches.map(row).join("")}</ol></div>
  <div class="tc-foot">
    <div class="tc-sum">
      <p class="tc-strip" aria-hidden="true">${bars}</p>
      <ul class="tc-key">${key}</ul>
    </div>
    ${stamp("MERGED", took(totalSeconds(m)))}
  </div>
</figure>`;
}

/** Each line is punched as it comes into view, and the lamp runs down the rail with the scroll. */
export function wireTimeCard(reduced: boolean): void {
  const card = document.querySelector<HTMLElement>("[data-timecard]");
  if (card === null || reduced) return;
  const fill = card.querySelector("[data-tc-fill]");
  if (fill !== null) {
    gsap.fromTo(
      fill,
      { scaleY: 0 },
      {
        scaleY: 1,
        ease: "none",
        scrollTrigger: {
          trigger: card.querySelector(".tc-rows"),
          start: "top 78%",
          end: "bottom 62%",
          scrub: 0.4,
        },
      },
    );
  }
  for (const line of card.querySelectorAll<HTMLElement>("[data-punch]")) {
    const hole = line.querySelector(".tc-hole");
    const at = line.querySelector(".tc-at");
    line.classList.add("due");
    ScrollTrigger.create({
      trigger: line,
      start: "top 80%",
      once: true,
      onEnter: () => {
        line.classList.remove("due");
        gsap.fromTo(hole, { scale: 1.7 }, { scale: 1, duration: 0.12, ease: "power4.in" });
        gsap.fromTo(at, { y: -2 }, { y: 0, duration: 0.12, delay: 0.12, ease: "power2.out" });
      },
    });
  }
  const strip = card.querySelector(".tc-strip");
  if (strip !== null) {
    gsap.from(strip, {
      clipPath: "inset(0 100% 0 0)",
      duration: 0.9,
      ease: "expo.out",
      scrollTrigger: { trigger: strip, start: "top 88%", once: true },
    });
  }
}
