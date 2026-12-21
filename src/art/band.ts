import { gsap } from "gsap";

/**
 * The sky between night and paper. Going down into paper the sun rises over a horizon and the stars
 * go out; going back into night the sun sinks and the stars come out. Both are scrubbed by the scroll,
 * so the visitor drives the time of day.
 */
const STARS = [
  [6, 14],
  [13, 38],
  [19, 9],
  [27, 26],
  [34, 12],
  [41, 33],
  [48, 7],
  [55, 22],
  [61, 40],
  [68, 11],
  [74, 29],
  [81, 16],
  [87, 36],
  [93, 8],
  [97, 24],
  [3, 30],
  [23, 44],
  [51, 46],
  [78, 46],
  [90, 50],
] as const;

function stars(seed: number): string {
  return STARS.map(([x, y], i) => {
    const s = (i + seed) % 3 === 0 ? 3 : 2;
    return `<i style="left:${(x + seed * 7) % 100}%;top:${y}%;width:${s}px;height:${s}px"></i>`;
  }).join("");
}

export function bandsMarkup(seed: number): string {
  return `<div class="band band-rise" aria-hidden="true"><div class="band-stars">${stars(seed)}</div><div class="band-sky"><div class="band-sun"></div></div><div class="band-hz"></div></div><div class="band band-set" aria-hidden="true"><div class="band-sun"></div><div class="band-stars">${stars(seed + 3)}</div></div>`;
}

export function wireBands(reduced: boolean): void {
  if (reduced) return;
  for (const band of document.querySelectorAll<HTMLElement>(".band-rise")) {
    const sun = band.querySelector(".band-sun");
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: band, start: "top bottom", end: "bottom 35%", scrub: 0.6 },
    });
    tl.fromTo(sun, { yPercent: 110 }, { yPercent: -55 }, 0)
      .fromTo(band.querySelector(".band-stars"), { opacity: 1 }, { opacity: 0 }, 0)
      .fromTo(band, { "--glow": 0.15 }, { "--glow": 1 }, 0);
  }
  for (const band of document.querySelectorAll<HTMLElement>(".band-set")) {
    const sun = band.querySelector(".band-sun");
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: band, start: "top 85%", end: "bottom top", scrub: 0.6 },
    });
    tl.fromTo(sun, { yPercent: -40, scale: 1 }, { yPercent: 160, scale: 1.18 }, 0)
      .fromTo(sun, { opacity: 1 }, { opacity: 0 }, 0.55)
      .fromTo(band.querySelector(".band-stars"), { opacity: 0 }, { opacity: 1 }, 0.35)
      .fromTo(band, { "--glow": 1 }, { "--glow": 0.15 }, 0);
  }
}
