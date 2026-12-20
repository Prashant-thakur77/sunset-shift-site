/**
 * The budget cap, as something to move. One night's queue runs one module at a time along a rail
 * of spend; the visitor drags the spend and sees the two rules act: at 80% of the cap no new
 * module starts, at 100% the module in flight stops at its next checkpoint and is parked.
 * The module costs are an illustration of the rule, not a recorded night, and the page says so.
 */

/** Share of the cap each module in the illustration costs, in queue order. */
export const CAP_COSTS: readonly number[] = [7, 9, 6, 8, 10, 7, 9, 8, 6, 9, 25];
/** Modules in the night's queue (the nightly maximum). */
export const CAP_QUEUE = 20;
export const SOFT_STOP = 80;
const RAIL_END = 106;

export type CapState = "queued" | "running" | "merged" | "parked" | "held";

export interface CapModule {
  n: number;
  start: number;
  end: number | null;
}

export function capModules(): CapModule[] {
  const out: CapModule[] = [];
  let at = 0;
  for (let i = 0; i < CAP_QUEUE; i++) {
    const cost = at < SOFT_STOP ? CAP_COSTS[i] : undefined;
    if (cost === undefined) {
      out.push({ n: i + 1, start: at, end: null });
      continue;
    }
    out.push({ n: i + 1, start: at, end: at + cost });
    at += cost;
  }
  return out;
}

/** The state of one module when `spent` percent of the cap is gone. */
export function capState(m: CapModule, spent: number): CapState {
  if (m.end === null) return spent >= SOFT_STOP ? "held" : "queued";
  if (spent < m.start) return "queued";
  if (spent >= m.end) return "merged";
  return spent >= 100 ? "parked" : "running";
}

/** One plain sentence for the current spend. */
export function capSay(spent: number, mods: CapModule[] = capModules()): string {
  const states = mods.map((m) => capState(m, spent));
  const merged = states.filter((s) => s === "merged").length;
  const held = mods.filter((m) => m.end === null).length;
  const running = mods.find((_, i) => states[i] === "running" || states[i] === "parked");
  const done = `${merged} merged`;
  if (spent >= 100 && running !== undefined)
    return `Cap reached. Module ${running.n} stops at its next checkpoint and is parked with its reason. ${done}; ${held} wait for the next night.`;
  if (spent >= SOFT_STOP)
    return `Soft stop. No new module starts${running === undefined ? "" : `; module ${running.n} may finish`}. ${done}; ${held} wait for the next night.`;
  return `${spent}% of the cap spent. ${running === undefined ? "Next module starting" : `Module ${running.n} running`}; the next may start after it. ${done}.`;
}

const pct = (v: number) => `${((v / RAIL_END) * 100).toFixed(3)}%`;

export function capPlay(initial = 64): string {
  const mods = capModules();
  const segs = mods
    .filter((m) => m.end !== null)
    .map(
      (m) =>
        `<span class="cap-seg" data-start="${m.start}" data-end="${m.end}" data-state="${capState(m, initial)}" style="left:${pct(m.start)};width:${pct((m.end ?? 0) - m.start)}"><span class="cap-n">${m.n}</span></span>`,
    )
    .join("");
  const held = mods
    .filter((m) => m.end === null)
    .map(
      (m) =>
        `<li class="cap-q" data-state="${capState(m, initial)}" data-start="${m.start}"><span>${m.n}</span></li>`,
    )
    .join("");
  return `<div class="cap" data-cap>
  <p class="label cap-h">Move the spend · one night, one module at a time</p>
  <div class="cap-rail" aria-hidden="true">
    <div class="cap-track">${segs}<span class="cap-hand" style="left:${pct(initial)}"></span></div>
    <span class="cap-mark soft" style="left:${pct(SOFT_STOP)}"><svg viewBox="0 0 30 40"><rect class="post" x="13" y="6" width="4" height="34"/><g class="arm"><rect x="15" y="6" width="15" height="5" rx="1"/></g><circle class="lamp" cx="15" cy="6" r="3.2"/></svg><span class="label">80% · no new module starts</span></span>
    <span class="cap-mark cap100" style="left:${pct(100)}"><svg viewBox="0 0 30 40"><rect x="4" y="26" width="22" height="6" rx="1"/><rect x="8" y="32" width="3" height="8"/><rect x="19" y="32" width="3" height="8"/></svg><span class="label">100% · stops at its checkpoint</span></span>
  </div>
  <ul class="cap-key label" aria-hidden="true"><li><span class="ck ck-soft"></span>80% · no new module starts</li><li><span class="ck ck-stop"></span>100% · stops at its checkpoint</li></ul>
  <div class="cap-ctl">
    <label class="label" for="cap-range">Share of the cap spent</label>
    <input id="cap-range" class="cap-range" type="range" min="0" max="100" step="1" value="${initial}" aria-valuetext="${initial}% of the cap spent">
    <button class="btn" type="button" data-cap-play>Run the night</button>
  </div>
  <p class="cap-say" aria-live="polite">${capSay(initial, mods)}</p>
  <div class="cap-queue"><span class="label">Still in the queue</span><ol>${held}</ol></div>
  <p class="label cap-src">An illustration of the rule with made-up module costs, not a recorded night. The rules are in config/nightly.json and config/budget.json.</p>
</div>`;
}

/** Wires every cap play on the page: the range moves the hand, the button runs a night through. */
export function wireCap(reduced: boolean, root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-cap]")) {
    const range = el.querySelector<HTMLInputElement>(".cap-range");
    const hand = el.querySelector<HTMLElement>(".cap-hand");
    const say = el.querySelector<HTMLElement>(".cap-say");
    const play = el.querySelector<HTMLButtonElement>("[data-cap-play]");
    if (range === null || hand === null || say === null) continue;
    const mods = capModules();
    const segs = [...el.querySelectorAll<HTMLElement>(".cap-seg, .cap-q")];
    let raf = 0;
    const show = (spent: number) => {
      range.value = String(spent);
      range.setAttribute("aria-valuetext", `${spent}% of the cap spent`);
      hand.style.left = pct(spent);
      el.classList.toggle("soft", spent >= SOFT_STOP);
      el.classList.toggle("capped", spent >= 100);
      for (const s of segs) {
        const start = Number(s.dataset.start);
        const end = s.dataset.end === undefined ? null : Number(s.dataset.end);
        s.dataset.state = capState({ n: 0, start, end }, spent);
      }
      say.textContent = capSay(spent, mods);
    };
    range.addEventListener("input", () => {
      cancelAnimationFrame(raf);
      show(Number(range.value));
    });
    play?.addEventListener("click", () => {
      cancelAnimationFrame(raf);
      if (reduced) {
        show(100);
        return;
      }
      const t0 = performance.now();
      const run = (now: number) => {
        const spent = Math.min(100, Math.round(((now - t0) / 4200) * 100));
        show(spent);
        if (spent < 100) raf = requestAnimationFrame(run);
      };
      raf = requestAnimationFrame(run);
    });
  }
}
