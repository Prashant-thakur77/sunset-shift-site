import { gsap } from "gsap";

export const LEADS = [
  {
    code: "SQ",
    name: "SonarQube gate",
    says: "The quality gate passes on the new code, without being changed or weakened.",
  },
  {
    code: "GT",
    name: "Gitar review",
    says: "The review has no open finding the rules call blocking.",
  },
  {
    code: "OR",
    name: "Frozen oracle",
    says: "The old tests, kept unchanged, still pass and still assert as much as before.",
  },
  {
    code: "BH",
    name: "Behaviour checks",
    says: "The migrated code answers the recorded inputs the same way the old code did.",
  },
  {
    code: "RG",
    name: "Release gate",
    says: "For a patch the agent wrote, the tests run again on the target runtime at that exact commit.",
  },
] as const;

/** Markup of the interlocked merge lever. Behaviour is attached by `wireLever`. */
export function leverMarkup(id: string): string {
  const leads = LEADS.map(
    (l) =>
      `<button type="button" class="il-lead plate-t" aria-pressed="false" data-lead="${l.code}" title="${l.name}" aria-label="${l.code}, ${l.name}: not passed. Press to pass it.">${l.code}</button>`,
  ).join("");
  return `<div class="interlock" id="${id}">
  <div class="il-plate">
    <span class="il-title plate-t">Merge → Main</span>
    <span class="il-leads" role="group" aria-label="Checks that must pass first">${leads}</span>
  </div>
  <div class="il-frame">
    <span class="il-stamp plate-t" aria-hidden="true">Refused</span>
    <span class="il-stamp ok plate-t" aria-hidden="true">Merged</span>
    <button type="button" class="il-lever" aria-describedby="${id}-status">
      <span class="sr-only">Pull the merge lever</span>
      ${leverArt()}
    </button>
    <div class="il-signal" aria-hidden="true"><span class="il-lamp"></span><span class="label">Signal</span></div>
  </div>
  <p class="il-status label" id="${id}-status" role="status" aria-live="polite">Lever normal. Press the five check plates to pass them, then pull the handle to the right: you are the person who approves. Pull now and it refuses.</p>
  <button type="button" class="il-reset label" data-off>Put the lever back</button>
</div>`;
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const REST = -20;
const THROWN = 20;
/** Degrees of lever travel for one SVG unit of pointer movement at the handle. */
const DEG_PER_UNIT = 0.3;

const PIVOT = { x: 120, y: 204 };

/** A point at radius `r` from the pivot, `deg` degrees clockwise from straight up. */
function polar(r: number, deg: number): string {
  const a = (deg * Math.PI) / 180;
  return `${(PIVOT.x + r * Math.sin(a)).toFixed(1)} ${(PIVOT.y - r * Math.cos(a)).toFixed(1)}`;
}

/** The lever drawn like a signal-box frame: notched quadrant, catch handle, floor slot. */
export function leverArt(): string {
  const inner = 108;
  const outer = 128;
  const band = `M${polar(outer, -32)} A${outer} ${outer} 0 0 1 ${polar(outer, 32)} L${polar(inner, 32)} A${inner} ${inner} 0 0 0 ${polar(inner, -32)} Z`;
  const notch = (deg: number) =>
    `<rect x="-6" y="-7" width="12" height="14" rx="1.5" fill="var(--inset)" transform="translate(${polar(118, deg).replace(" ", ",")}) rotate(${deg})"/>`;
  const mark = (deg: number, text: string) => {
    const [x, y] = polar(118, deg).split(" ");
    // Set just below the end of the quadrant, clear of its outline.
    return `<text x="${x}" y="${Number(y) + 24}" text-anchor="middle" dominant-baseline="middle" class="il-nr">${text}</text>`;
  };
  return `<svg viewBox="0 0 240 230" aria-hidden="true">
        <path d="${band}" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
        ${notch(REST)}${notch(THROWN)}
        ${mark(-39, "HOLD")}${mark(39, "MERGE")}
        <g class="il-arm">
          <path d="M113 212 L127 212 L124.5 58 L115.5 58 Z" fill="var(--amber)"/>
          <path d="M120 212 L127 212 L124.5 58 L120 58 Z" fill="var(--inlay)" opacity=".18"/>
          <rect x="114.5" y="14" width="11" height="46" rx="5.5" fill="var(--plate)"/>
          <rect x="117" y="18" width="3" height="36" rx="1.5" fill="#fff" opacity=".55"/>
          <g class="il-catch">
            <rect x="128" y="26" width="5" height="34" rx="2.5" fill="var(--amber)"/>
            <path d="M130.5 60 L130.5 82" stroke="var(--amber)" stroke-width="2.5"/>
            <rect x="112" y="81" width="16" height="11" rx="2" fill="var(--inlay)" stroke="var(--amber)" stroke-width="1.5"/>
          </g>
          <rect x="114" y="150" width="12" height="20" rx="1.5" fill="var(--plate)"/>
          <text x="120" y="160.5" text-anchor="middle" dominant-baseline="middle" class="il-no">1</text>
        </g>
        <rect x="24" y="204" width="192" height="20" rx="3" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
        <rect x="70" y="209" width="100" height="6" rx="3" fill="var(--inset)"/>
      </svg>`;
}

/** Attaches the interlock: the lever refuses until every lead is reversed. */
export function wireLever(
  root: HTMLElement,
  onSound?: (kind: "clunk" | "refuse") => void,
): () => void {
  const arm = root.querySelector<SVGGElement>(".il-arm");
  const lever = root.querySelector<HTMLButtonElement>(".il-lever");
  const status = root.querySelector<HTMLElement>(".il-status");
  const reset = root.querySelector<HTMLButtonElement>(".il-reset");
  const catchBlock = root.querySelector<SVGGElement>(".il-catch");
  const refusedStamp = root.querySelector<HTMLElement>(".il-stamp:not(.ok)");
  const mergedStamp = root.querySelector<HTMLElement>(".il-stamp.ok");
  // The lead definitions beside the lever, when the page has them, follow the plate.
  const defs = (root.closest("main") ?? document).querySelectorAll<HTMLElement>("[data-lead-def]");
  const def = (code: string | undefined) =>
    [...defs].find((d) => d.dataset.leadDef === code) ?? null;
  const leads = [...root.querySelectorAll<HTMLButtonElement>(".il-lead")];
  if (arm === null || lever === null || status === null || reset === null) return () => {};
  let thrown = false;
  gsap.set(arm, { rotation: REST, svgOrigin: "120 204" });

  const pending = () => leads.filter((b) => b.getAttribute("aria-pressed") !== "true");
  const setLead = (b: HTMLButtonElement, on: boolean) => {
    const lead = LEADS.find((l) => l.code === b.dataset.lead);
    b.setAttribute("aria-pressed", String(on));
    def(b.dataset.lead)?.classList.toggle("on", on);
    b.setAttribute(
      "aria-label",
      `${b.dataset.lead ?? ""}, ${lead?.name ?? b.textContent}: ${on ? "passed" : "not passed"}. Press to ${on ? "undo" : "pass it"}.`,
    );
  };
  const onLead = (event: Event) => {
    if (thrown) return;
    const b = event.currentTarget as HTMLButtonElement;
    setLead(b, b.getAttribute("aria-pressed") !== "true");
    const left = pending();
    status.textContent =
      left.length === 0
        ? "All five checks passed. The lever is free: your pull is the person\u2019s yes."
        : `Still normal: ${left.map((l) => l.dataset.lead).join(", ")}.`;
  };
  const onPull = () => {
    if (thrown) return;
    const left = pending();
    if (left.length > 0) {
      onSound?.("refuse");
      status.textContent = `Refused. ${new Intl.ListFormat("en-GB").format(left.map((l) => l.dataset.lead ?? ""))} ${left.length === 1 ? "has" : "have"} not passed, so the lever will not move.`;
      root.classList.add("refusing");
      // Under reduced motion the stamp is simply set, then lifted with the refusal.
      if (reduced() && refusedStamp !== null) {
        gsap.set(refusedStamp, { opacity: 1 });
        window.setTimeout(() => gsap.set(refusedStamp, { opacity: 0 }), 1600);
      }
      if (!reduced()) {
        // The arm starts to move, hits the locked catch and stops dead, then settles back.
        gsap
          .timeline()
          .to(catchBlock, { y: -5, duration: 0.06, ease: "power2.out" })
          .to(arm, { rotation: REST + 12, duration: 0.07, ease: "power2.in" }, "<")
          .to(root, { x: 3, duration: 0.03, ease: "none" })
          .to(root, { x: -2, duration: 0.04, ease: "none" })
          .to(root, { x: 0, duration: 0.05, ease: "none" })
          .to(arm, { rotation: REST, duration: 0.18, ease: "power3.out" }, "+=0.05")
          .to(catchBlock, { y: 0, duration: 0.12, ease: "power3.in" }, "<");
        if (refusedStamp !== null)
          gsap
            .timeline()
            .fromTo(
              refusedStamp,
              { opacity: 0, scale: 1.5 },
              { opacity: 1, scale: 1, duration: 0.12, ease: "power4.in" },
            )
            .to(refusedStamp, { opacity: 0, duration: 0.3, ease: "power2.in" }, "+=0.9");
        // The plates still normal blink twice at full red and stay lit.
        gsap.fromTo(
          left,
          { opacity: 1 },
          { opacity: 0.6, duration: 0.1, repeat: 3, yoyo: true, ease: "steps(1)" },
        );
      }
      window.setTimeout(() => root.classList.remove("refusing"), 900);
      return;
    }
    thrown = true;
    onSound?.("clunk");
    root.classList.add("clear");
    status.textContent = "Line clear. Every check agreed, so the change merges into main.";
    if (reduced()) gsap.set(arm, { rotation: THROWN });
    else
      gsap
        .timeline()
        .to(catchBlock, { y: -6, duration: 0.08, ease: "power2.out" })
        .to(arm, { rotation: THROWN, duration: 0.22, ease: "back.out(1.2)" })
        .to(catchBlock, { y: 0, duration: 0.1, ease: "power3.in" }, "-=0.04");
    reset.removeAttribute("data-off");
    for (const d of defs) d.classList.add("merged");
    // The board's MAIN line shows the merge too: the lever and the track are one frame.
    for (const m of document.querySelectorAll(".board .rail.main")) m.classList.add("clear");
    if (mergedStamp !== null) {
      if (reduced()) gsap.set(mergedStamp, { opacity: 1 });
      else
        gsap.fromTo(
          mergedStamp,
          { opacity: 0, scale: 1.5 },
          { opacity: 1, scale: 1, duration: 0.14, delay: 0.3, ease: "power4.in" },
        );
    }
  };
  const onReset = () => {
    thrown = false;
    root.classList.remove("clear");
    for (const b of leads) setLead(b, false);
    for (const d of defs) d.classList.remove("merged");
    for (const m of document.querySelectorAll(".board .rail.main")) m.classList.remove("clear");
    if (mergedStamp !== null) gsap.to(mergedStamp, { opacity: 0, duration: 0.2 });
    gsap.to(arm, { rotation: REST, duration: reduced() ? 0 : 0.32, ease: "power3.inOut" });
    status.textContent =
      "Lever normal. Press the five check plates to pass them, then pull the handle to the right: you are the person who approves. Pull now and it refuses.";
    reset.setAttribute("data-off", "");
    lever.focus();
  };
  // Arriving from "Pull the lever": point at the five leads once, so the first thing to do is plain.
  const onHint = () => {
    if (thrown) return;
    root.classList.add("hinting");
    window.setTimeout(() => root.classList.remove("hinting"), 1600);
    if (!reduced())
      gsap.fromTo(
        pending(),
        { y: 0 },
        { y: -7, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1, stagger: 0.09 },
      );
  };
  // The handle can be pulled by hand: it follows the pointer to the right, bites on the
  // locked catch while a check is still normal, and throws past halfway once all have passed.
  const svg = lever.querySelector("svg");
  let drag: { x0: number; scale: number; moved: boolean; bit: boolean } | null = null;
  let swallowClick = false;
  const onDown = (e: PointerEvent) => {
    if (thrown || e.button !== 0) return;
    const w = svg?.getBoundingClientRect().width ?? 240;
    drag = { x0: e.clientX, scale: 240 / (w || 240), moved: false, bit: false };
    lever.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (drag === null) return;
    const dx = (e.clientX - drag.x0) * drag.scale;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    const free = pending().length === 0;
    const want = REST + Math.max(0, dx) * DEG_PER_UNIT;
    const limit = free ? THROWN : REST + 9;
    if (!free && want > limit && !drag.bit) {
      drag.bit = true;
      root.classList.add("refusing");
      if (catchBlock !== null) gsap.to(catchBlock, { y: -5, duration: 0.06 });
    }
    gsap.set(arm, { rotation: Math.min(want, limit) });
  };
  const onUp = () => {
    if (drag === null) return;
    const { moved } = drag;
    drag = null;
    if (!moved) return;
    swallowClick = true;
    window.setTimeout(() => {
      swallowClick = false;
    }, 80);
    if (catchBlock !== null) gsap.to(catchBlock, { y: 0, duration: 0.12 });
    const rot = Number(gsap.getProperty(arm, "rotation"));
    if (pending().length > 0 || rot > (REST + THROWN) / 2) onPull();
    else gsap.to(arm, { rotation: REST, duration: 0.25, ease: "power3.out" });
  };
  const onCancel = () => {
    if (drag === null) return;
    drag = null;
    root.classList.remove("refusing");
    gsap.to(arm, { rotation: REST, duration: 0.25, ease: "power3.out" });
  };
  const onClick = () => {
    if (swallowClick) return;
    onPull();
  };
  for (const b of leads) b.addEventListener("click", onLead);
  lever.addEventListener("click", onClick);
  lever.addEventListener("pointerdown", onDown);
  lever.addEventListener("pointermove", onMove);
  lever.addEventListener("pointerup", onUp);
  lever.addEventListener("pointercancel", onCancel);
  reset.addEventListener("click", onReset);
  root.addEventListener("lever-hint", onHint);
  return () => {
    root.removeEventListener("lever-hint", onHint);
    for (const b of leads) b.removeEventListener("click", onLead);
    lever.removeEventListener("click", onClick);
    lever.removeEventListener("pointerdown", onDown);
    lever.removeEventListener("pointermove", onMove);
    lever.removeEventListener("pointerup", onUp);
    lever.removeEventListener("pointercancel", onCancel);
    reset.removeEventListener("click", onReset);
  };
}
