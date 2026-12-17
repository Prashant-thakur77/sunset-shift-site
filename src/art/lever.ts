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
] as const;

/** Markup of the interlocked merge lever. Behaviour is attached by `wireLever`. */
export function leverMarkup(id: string): string {
  const leads = LEADS.map(
    (l) =>
      `<button type="button" class="il-lead plate-t" aria-pressed="false" data-lead="${l.code}" aria-label="${l.name}: normal. Press to reverse.">${l.code}</button>`,
  ).join("");
  return `<div class="interlock" id="${id}">
  <div class="il-plate">
    <span class="il-title plate-t">Merge → Main</span>
    <span class="il-leads" role="group" aria-label="Leads that must be reversed first">${leads}</span>
  </div>
  <div class="il-frame">
    <button type="button" class="il-lever" aria-describedby="${id}-status">
      <span class="sr-only">Pull the merge lever</span>
      <svg viewBox="0 0 240 220" aria-hidden="true">
        <path d="M40 200 A110 110 0 0 1 200 200" fill="none" stroke="var(--line-strong)" stroke-width="14" stroke-linecap="round"/>
        <path d="M40 200 A110 110 0 0 1 200 200" fill="none" stroke="var(--inset)" stroke-width="6" stroke-linecap="round"/>
        <g class="il-arm" style="transform-origin:120px 204px">
          <line x1="120" y1="204" x2="120" y2="58" stroke="var(--amber)" stroke-width="12" stroke-linecap="round"/>
          <rect x="102" y="30" width="36" height="34" rx="5" fill="var(--amber)"/>
          <rect x="108" y="66" width="24" height="10" rx="2" fill="var(--inlay)" opacity=".55"/>
        </g>
        <circle cx="120" cy="204" r="12" fill="var(--inlay)" stroke="var(--amber)" stroke-width="3"/>
      </svg>
    </button>
    <div class="il-signal" aria-hidden="true"><span class="il-lamp"></span><span class="label">Signal</span></div>
  </div>
  <p class="il-status label" id="${id}-status" role="status" aria-live="polite">Lever normal. Reverse the four leads, or pull now and see it refuse.</p>
  <button type="button" class="il-reset label" hidden>Put the lever back</button>
</div>`;
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const REST = -20;
const THROWN = 20;

/** Attaches the interlock: the lever refuses until every lead is reversed. */
export function wireLever(
  root: HTMLElement,
  onSound?: (kind: "clunk" | "refuse") => void,
): () => void {
  const arm = root.querySelector<SVGGElement>(".il-arm");
  const lever = root.querySelector<HTMLButtonElement>(".il-lever");
  const status = root.querySelector<HTMLElement>(".il-status");
  const reset = root.querySelector<HTMLButtonElement>(".il-reset");
  const leads = [...root.querySelectorAll<HTMLButtonElement>(".il-lead")];
  if (arm === null || lever === null || status === null || reset === null) return () => {};
  let thrown = false;
  gsap.set(arm, { rotation: REST, svgOrigin: "120 204" });

  const pending = () => leads.filter((b) => b.getAttribute("aria-pressed") !== "true");
  const setLead = (b: HTMLButtonElement, on: boolean) => {
    const lead = LEADS.find((l) => l.code === b.dataset.lead);
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute(
      "aria-label",
      `${lead?.name ?? b.textContent}: ${on ? "reversed" : "normal"}. Press to ${on ? "put back" : "reverse"}.`,
    );
  };
  const onLead = (event: Event) => {
    if (thrown) return;
    const b = event.currentTarget as HTMLButtonElement;
    setLead(b, b.getAttribute("aria-pressed") !== "true");
    const left = pending();
    status.textContent =
      left.length === 0
        ? "All four leads reversed. The lever is free."
        : `Still normal: ${left.map((l) => l.dataset.lead).join(", ")}.`;
  };
  const onPull = () => {
    if (thrown) return;
    const left = pending();
    if (left.length > 0) {
      onSound?.("refuse");
      status.textContent = `Refused. ${new Intl.ListFormat("en-GB").format(left.map((l) => l.dataset.lead ?? ""))} not reversed, so the lever will not move.`;
      root.classList.add("refusing");
      if (!reduced()) {
        gsap
          .timeline()
          .to(arm, { rotation: REST + 2.4, duration: 0.09, ease: "power2.out" })
          .to(arm, { rotation: REST, duration: 0.16, ease: "power3.out" });
        gsap.fromTo(
          left,
          { opacity: 1 },
          { opacity: 0.35, duration: 0.09, repeat: 5, yoyo: true, ease: "steps(1)" },
        );
      }
      window.setTimeout(() => root.classList.remove("refusing"), 900);
      return;
    }
    thrown = true;
    onSound?.("clunk");
    root.classList.add("clear");
    status.textContent = "Line clear. Every lead agreed, so the change merges into main.";
    if (reduced()) gsap.set(arm, { rotation: THROWN });
    else gsap.to(arm, { rotation: THROWN, duration: 0.2, ease: "back.out(1.2)" });
    reset.hidden = false;
  };
  const onReset = () => {
    thrown = false;
    root.classList.remove("clear");
    for (const b of leads) setLead(b, false);
    gsap.to(arm, { rotation: REST, duration: reduced() ? 0 : 0.32, ease: "power3.inOut" });
    status.textContent = "Lever normal. Reverse the four leads, or pull now and see it refuse.";
    reset.hidden = true;
    lever.focus();
  };
  for (const b of leads) b.addEventListener("click", onLead);
  lever.addEventListener("click", onPull);
  reset.addEventListener("click", onReset);
  return () => {
    for (const b of leads) b.removeEventListener("click", onLead);
    lever.removeEventListener("click", onPull);
    reset.removeEventListener("click", onReset);
  };
}
