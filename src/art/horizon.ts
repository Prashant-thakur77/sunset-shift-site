import { gsap } from "gsap";
import { GATES } from "./track.ts";

/**
 * The hero's horizon: the line the night ends on is the track into MAIN. Sidings come down a ladder
 * from the left, the five gate signals stand in front of the setting sun, and MAIN runs off the right
 * edge. It is a diagram, not a log: the token that runs it shows how any module reaches main.
 */
const W = 1600;
const H = 360;
const HZ = 250; // the horizon, and the line every module has to travel
const LADDER_FOOT = 740;
const MAIN_X = 1330;
export const GATE_X = [900, 990, 1080, 1170, 1260] as const;
const SIDINGS = [142, 168, 194, 220] as const;
const SUN = { x: 1080, y: 268, r: 156 };

/** A siding from off the left edge, turning down the ladder at 45 degrees onto the horizon, then on to MAIN. */
export function sidingPath(y: number): string {
  const turn = LADDER_FOOT - (HZ - y);
  return `M-24 ${y} H${turn - 16} Q${turn} ${y} ${turn + 11} ${y + 11} L${LADDER_FOOT} ${HZ} H${W + 40}`;
}

export function horizonMarkup(): string {
  const sidings = SIDINGS.map(
    (y, i) =>
      `<path class="hz-siding" pathLength="1" data-i="${i}" d="${sidingPath(y)}" fill="none" stroke="var(--text)" stroke-opacity="0.55" stroke-width="2.5"/><circle class="hz-lamp" cx="${300 + i * 34}" cy="${y}" r="6" fill="var(--inset)" stroke="var(--quiet)" stroke-width="1.5"/>`,
  ).join("");
  const gates = GATES.map((g, i) => {
    const x = GATE_X[i] ?? 0;
    return `<g class="hz-gate" data-gate="${g}"><line x1="${x}" y1="${HZ - 2}" x2="${x}" y2="${HZ - 58}" stroke="var(--ground)" stroke-width="7"/><rect x="${x - 15}" y="${HZ - 92}" width="30" height="36" rx="6" fill="var(--ground)"/><circle class="hz-glamp" cx="${x}" cy="${HZ - 74}" r="8.5" fill="var(--inset)" stroke="var(--quiet)" stroke-width="1.5"/><text x="${x}" y="${HZ + 46}" text-anchor="middle" font-family="var(--mono)" font-size="17" fill="var(--quiet)">${g}</text></g>`;
  }).join("");
  const glints = [0, 1, 2, 3, 4]
    .map((k) => {
      const w = SUN.r * (1.5 - k * 0.26);
      return `<rect x="${(SUN.x - w / 2).toFixed(0)}" y="${HZ + 8 + k * 7}" width="${w.toFixed(0)}" height="2" fill="var(--sun)" opacity="${(0.42 - k * 0.08).toFixed(2)}"/>`;
    })
    .join("");
  return `<svg class="hz" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
<defs>
  <filter id="hz-blur" filterUnits="userSpaceOnUse" x="${SUN.x - 700}" y="-500" width="1400" height="1100"><feGaussianBlur stdDeviation="70"/></filter>
  <linearGradient id="hz-band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--inset)" stop-opacity="0.92"/><stop offset="1" stop-color="var(--inset)"/></linearGradient>
  <clipPath id="hz-sky"><rect x="0" y="-400" width="${W}" height="${HZ + 400}"/></clipPath>
</defs>
<g class="hz-sun" clip-path="url(#hz-sky)"><circle class="hz-glow" cx="${SUN.x}" cy="${HZ}" r="${SUN.r * 1.9}" fill="var(--sun)" opacity="0.42" filter="url(#hz-blur)"/><circle class="hz-disc" cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="var(--sun)"/></g>
<rect x="0" y="${HZ}" width="${W}" height="${H - HZ}" fill="url(#hz-band)"/>
<g class="hz-glints">${glints}</g>
<text class="hz-small" x="300" y="${SIDINGS[0] - 16}" font-family="var(--mono)" font-size="15" fill="var(--quiet)" letter-spacing="1">SIDINGS · ONE PER MODULE</text>
${sidings}
<line class="hz-line" pathLength="1" x1="0" y1="${HZ}" x2="${MAIN_X}" y2="${HZ}" stroke="var(--text)" stroke-opacity="0.8" stroke-width="2.5"/>
<line class="hz-main" pathLength="1" x1="${MAIN_X}" y1="${HZ}" x2="${W}" y2="${HZ}" stroke="var(--text)" stroke-width="7"/>
<text class="hz-main-t" x="${W - 18}" y="${HZ + 46}" text-anchor="end" font-family="var(--mono)" font-size="17" font-weight="700" fill="var(--text)">MAIN</text>
${gates}
<circle class="hz-token" r="9" cx="-40" cy="${HZ}" fill="var(--amber)" stroke="var(--ground)" stroke-width="3"/>
</svg>`;
}

/**
 * Brings the horizon in, then runs the diagram on a loop while it is on screen: one module passes all
 * five gates and enters MAIN; the next is stopped at a gate and turned back. The sun sets as the hero
 * scrolls away. With reduced motion the scene stays still.
 */
export function wireHorizon(reduced: boolean): void {
  const fig = document.querySelector<HTMLElement>("[data-horizon]");
  const svg = fig?.querySelector<SVGSVGElement>("svg.hz");
  const say = fig?.querySelector<HTMLElement>("[data-hz-say]");
  if (fig === undefined || fig === null || svg === null || svg === undefined) return;
  if (reduced) return;
  const token = svg.querySelector<SVGCircleElement>(".hz-token");
  const sidings = [...svg.querySelectorAll<SVGPathElement>(".hz-siding")];
  const lamps = [...svg.querySelectorAll<SVGCircleElement>(".hz-lamp")];
  const glamps = [...svg.querySelectorAll<SVGCircleElement>(".hz-glamp")];
  const main = svg.querySelector<SVGLineElement>(".hz-main");
  if (token === null || main === null) return;

  // Entrance: the line draws, the signals stand up, the sun comes up to where it will set from.
  gsap.set([...sidings, svg.querySelector(".hz-line"), main], {
    strokeDasharray: 1,
    strokeDashoffset: 1,
  });
  const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
  intro
    .to(svg.querySelector(".hz-line"), { strokeDashoffset: 0, duration: 1.4 }, 0.15)
    .to(main, { strokeDashoffset: 0, duration: 0.6 }, 0.9)
    .to(sidings, { strokeDashoffset: 0, duration: 1.1, stagger: 0.08 }, 0.3)
    .from(
      svg.querySelectorAll(".hz-gate"),
      { y: 40, opacity: 0, duration: 0.8, stagger: 0.07 },
      0.5,
    )
    .from(
      svg.querySelector(".hz-disc"),
      { attr: { cy: SUN.y + 120 }, duration: 1.8, ease: "power3.out" },
      0,
    )
    .from(svg.querySelector(".hz-glow"), { opacity: 0, duration: 1.6 }, 0.1)
    .from(svg.querySelector(".hz-glints"), { opacity: 0, duration: 1.2 }, 0.8);

  // The sun sets as the hero leaves the screen.
  gsap.to(svg.querySelector(".hz-sun"), {
    y: 110,
    ease: "none",
    scrollTrigger: { trigger: fig, start: "top 60%", end: "bottom top", scrub: 0.6 },
  });

  const unlit = (c: SVGCircleElement) => {
    c.setAttribute("fill", "var(--inset)");
    c.setAttribute("stroke", "var(--quiet)");
  };
  const light = (c: SVGCircleElement, colour: string) => {
    c.setAttribute("fill", colour);
    c.setAttribute("stroke", "none");
    gsap.fromTo(c, { scale: 1.5, transformOrigin: "center" }, { scale: 1, duration: 0.2 });
  };
  const tell = (text: string) => {
    if (say === null || say === undefined) return;
    gsap.fromTo(say, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.32, ease: "expo.out" });
    say.textContent = text;
  };
  // Where along a siding's path the token stands under each gate.
  const stopsOn = (p: SVGPathElement) => {
    const len = p.getTotalLength();
    const at: number[] = [];
    let g = 0;
    for (let d = 0; d <= len && g < GATE_X.length; d += 2) {
      if (p.getPointAtLength(d).x >= (GATE_X[g] ?? 0)) {
        at.push(d);
        g += 1;
      }
    }
    return { len, at };
  };
  const put = (p: SVGPathElement, d: number) => {
    const pt = p.getPointAtLength(d);
    token.setAttribute("cx", pt.x.toFixed(1));
    token.setAttribute("cy", pt.y.toFixed(1));
  };

  let run = 0;
  const loop = gsap.timeline({ paused: true });
  const build = () => {
    loop.clear();
    // Two passes per loop: a module that passes everything, then one a gate refuses.
    const passes: { siding: number; refusedAt: number | null }[] = [
      { siding: run % 4, refusedAt: null },
      { siding: (run + 2) % 4, refusedAt: 2 + (run % 3) },
    ];
    for (const pass of passes) {
      const p = sidings[pass.siding];
      const lamp = lamps[pass.siding];
      if (p === undefined || lamp === undefined) continue;
      const { len, at } = stopsOn(p);
      const pos = { d: 0 };
      const move = (to: number, dur: number, ease = "power1.inOut") =>
        loop.to(pos, { d: to, duration: dur, ease, onUpdate: () => put(p, pos.d) });
      loop.call(() => {
        for (const g of glamps) unlit(g);
        main.setAttribute("stroke", "var(--text)");
        put(p, 0);
        gsap.set(token, { opacity: 1 });
        light(lamp, "var(--amber)");
        tell("A module leaves its siding for the gates.");
      });
      let last = 0;
      const gates = pass.refusedAt === null ? GATE_X.length : pass.refusedAt + 1;
      for (let g = 0; g < gates; g += 1) {
        const target = at[g] ?? len;
        move(target, g === 0 ? 2.2 : 0.55, g === 0 ? "power2.inOut" : "power1.inOut");
        last = target;
        const lampEl = glamps[g];
        const name =
          ["SonarQube", "Gitar", "the original tests", "the behaviour checks", "the release gate"][
            g
          ] ?? "";
        if (pass.refusedAt === g) {
          loop.call(() => {
            if (lampEl !== undefined) light(lampEl, "var(--refused)");
            light(lamp, "var(--refused)");
            tell(`Refused by ${name}. The reason is written down; nothing reaches main.`);
          });
          loop.to(
            pos,
            { d: last - 70, duration: 0.9, ease: "power2.out", onUpdate: () => put(p, pos.d) },
            "+=0.5",
          );
          loop.to(token, { opacity: 0, duration: 0.4 }, "+=0.6");
          loop.call(() => unlit(lamp), [], "+=0.6");
        } else {
          loop.call(() => {
            if (lampEl !== undefined) light(lampEl, "var(--merged)");
            if (g === GATE_X.length - 1) tell("All five checks agree. Merged.");
            else if (g === 0) tell(`Checked by ${name}…`);
          });
          loop.to({}, { duration: 0.22 });
        }
      }
      if (pass.refusedAt === null) {
        loop.call(() => {
          main.setAttribute("stroke", "var(--merged)");
          light(lamp, "var(--merged)");
        });
        move(len, 1.2, "power2.in");
        loop.call(() => unlit(lamp), [], "+=0.8");
        loop.to({}, { duration: 0.4 });
      }
    }
    loop.to({}, { duration: 0.6 });
  };
  build();
  loop.eventCallback("onComplete", () => {
    run += 1;
    build();
    loop.restart();
  });
  const io = new IntersectionObserver(
    ([e]) => {
      if (e?.isIntersecting === true && !document.hidden) loop.play();
      else loop.pause();
    },
    { threshold: 0.2 },
  );
  intro.eventCallback("onComplete", () => io.observe(fig));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) loop.pause();
  });
}
