import { gsap } from "gsap";
import { REHEARSAL } from "../data/rehearsal.ts";

const SVG = "http://www.w3.org/2000/svg";

/** What the line under the board says at each moment of the replay, from the kill test's own log. */
function says(step: string): string {
  const s = REHEARSAL.stops.find((x) => x.step === step);
  return s === undefined ? "" : `${s.label}: ${s.says}`;
}

function el<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string>) {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

/**
 * Plays the seed-12 kill test once on the hero board: the merged module's token runs its siding,
 * the crew is killed while the Gatekeeper opens the pull request, the night starts again and asks
 * the remote, then the token passes the five gates and enters MAIN. Without script, or with reduced
 * motion, the board simply shows how that night ended.
 */
export function wireHeroReplay(reduced: boolean): void {
  const fig = document.querySelector<HTMLElement>("[data-hero-replay]");
  if (fig === null || reduced) return;
  const svg = [...fig.querySelectorAll<SVGSVGElement>("svg.board")].find(
    (s) => s.getBoundingClientRect().width > 0,
  );
  const say = fig.querySelector<HTMLElement>("[data-hero-say]");
  const path = svg?.querySelector<SVGPathElement>(".travel");
  if (svg === undefined || say === null || path === null || path === undefined) return;
  const gates = [...svg.querySelectorAll<SVGCircleElement>(".gate-lamp")];
  const gateX = gates.map((g) => Number(g.getAttribute("cx")));
  const firstGate = gateX[0] ?? 0;
  const len = path.getTotalLength();
  // Where the token stands when the plug is pulled: just short of the first gate.
  let cutAt = len * 0.6;
  for (let d = 0; d <= len; d += 4) {
    if (path.getPointAtLength(d).x >= firstGate - 26) {
      cutAt = d;
      break;
    }
  }
  const mergedLamp = svg.querySelector<SVGCircleElement>('.sec[data-state="merged"] .lamp-c');
  const stopped = [
    ...svg.querySelectorAll<SVGGElement>('.sec[data-state="parked"], .sec[data-state="refused"]'),
  ];
  // The parked and refused modules each run their own siding and halt at its buffer.
  const runs = stopped.map((row) => {
    const state = row.dataset.state ?? "";
    const p = svg.querySelector<SVGPathElement>(`.travel-stop[data-state="${state}"]`);
    const lamp = row.querySelector<SVGCircleElement>(".lamp-c");
    const o = p?.getPointAtLength(0);
    const tok = el("circle", {
      class: "hr-token",
      r: path.dataset.r ?? "7",
      cx: String(o?.x ?? 0),
      cy: String(o?.y ?? 0),
      opacity: "0",
    });
    svg.append(tok);
    return { row, state, p, lamp, tok, fill: lamp?.getAttribute("fill") ?? "", at: { d: 0 } };
  });
  const start = path.getPointAtLength(0);
  const token = el("circle", {
    class: "hr-token",
    r: path.dataset.r ?? "7",
    cx: String(start.x),
    cy: String(start.y),
  });
  svg.append(token);
  const unlit = "var(--inset)";
  for (const g of gates) g.setAttribute("fill", unlit);
  const resetStops = () => {
    for (const r of runs) {
      r.row.style.opacity = "0.35";
      r.lamp?.setAttribute("fill", unlit);
      r.at.d = 0;
      const o = r.p?.getPointAtLength(0);
      gsap.set(r.tok, { opacity: 0, attr: { cx: o?.x ?? 0, cy: o?.y ?? 0 } });
    }
  };
  resetStops();
  mergedLamp?.setAttribute("fill", unlit);

  const pos = { d: 0 };
  const move = () => {
    const p = path.getPointAtLength(pos.d);
    token.setAttribute("cx", p.x.toFixed(1));
    token.setAttribute("cy", p.y.toFixed(1));
    gates.forEach((g, i) => {
      if (p.x >= (gateX[i] ?? Infinity)) g.setAttribute("fill", "var(--merged)");
    });
  };
  const line = (text: string) => () => {
    say.textContent = text;
  };
  const cut = path.getPointAtLength(cutAt);
  const mark = el("g", { class: "hr-kill", opacity: "0" });
  // The mark is drawn at the board's own scale, so the phone board (drawn larger) gets a larger mark.
  const k = Number(path.dataset.r ?? "7") / 7;
  mark.append(
    // Left of the cut, in the open space under the sidings, clear of the gate lamps.
    el("rect", {
      x: String(cut.x - 104 * k),
      y: String(cut.y - 30 * k),
      width: String(84 * k),
      height: String(24 * k),
      rx: "3",
    }),
  );
  const t = el("text", {
    x: String(cut.x - 62 * k),
    y: String(cut.y - 13 * k),
    "text-anchor": "middle",
    "font-size": String(13 * k),
  });
  t.textContent = "KILLED";
  mark.append(t);
  svg.append(mark);

  const track = [...svg.children].filter(
    (c) =>
      !c.classList.contains("hr-kill") && !c.classList.contains("hr-token") && c.tagName !== "defs",
  );
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  tl.call(line(says("characterize")))
    .to(pos, { d: cutAt * 0.45, duration: 1.1, ease: "power1.inOut", onUpdate: move })
    .call(line(says("codemod")))
    .to(pos, { d: cutAt, duration: 1.0, ease: "power1.in", onUpdate: move })
    .call(line(says("gatekeep")))
    .to(mark, { opacity: 1, duration: 0.12 })
    .to(track, { opacity: 0.35, duration: 0.15 }, "<")
    .to({}, { duration: 1.0 })
    .call(line(says("restart")))
    .to(track, {
      opacity: (_i: number, t: Element) => (stopped.includes(t as SVGGElement) ? 0.35 : 1),
      duration: 0.3,
    })
    .to({}, { duration: 0.8 })
    .call(line(says("reconcile")))
    .to(mark, { opacity: 0, duration: 0.4 }, "+=0.9")
    .to(pos, { d: len, duration: 2.2, ease: "power2.inOut", onUpdate: move })
    .call(() => {
      mergedLamp?.setAttribute("fill", "var(--merged)");
      say.textContent = `${says("o/merged · core")}.`;
    })
    .to(token, { opacity: 0, duration: 0.6 }, "+=0.6");
  for (const r of runs) {
    if (r.p === null || r.p === undefined) continue;
    const p = r.p;
    const end = p.getTotalLength();
    tl.call(line(says(`o/${r.state} · core`)), [], "+=0.3")
      .to(r.row, { opacity: 1, duration: 0.3 })
      .to(r.tok, { opacity: 1, duration: 0.15 }, "<")
      .to(r.at, {
        d: end,
        duration: 1.2,
        ease: "power2.out",
        onUpdate: () => {
          const q = p.getPointAtLength(r.at.d);
          r.tok.setAttribute("cx", q.x.toFixed(1));
          r.tok.setAttribute("cy", q.y.toFixed(1));
        },
      })
      .call(() => r.lamp?.setAttribute("fill", r.fill))
      .to(r.tok, { opacity: 0, duration: 0.5 }, "+=0.5");
  }
  tl.call(
    line(
      `${svg.querySelectorAll('.sec[data-state="merged"]').length} merged, ${runs.length} stopped before main. ${REHEARSAL.repeated} writes sent twice.`,
    ),
    [],
    "+=0.4",
  );

  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        tl.delay(1.4).play();
      }
    },
    { threshold: 0.4 },
  );
  io.observe(fig);
  fig.querySelector<HTMLButtonElement>("[data-hero-again]")?.addEventListener("click", () => {
    for (const g of gates) g.setAttribute("fill", unlit);
    resetStops();
    mergedLamp?.setAttribute("fill", unlit);
    gsap.set(token, { opacity: 1 });
    pos.d = 0;
    move();
    tl.delay(0).restart();
  });
}
