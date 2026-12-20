/**
 * The pull-the-plug strip: one real run of the kill test laid out as a line of lamps. The rail is
 * cut where the process was killed and carries on where the same night started again.
 */
import { REHEARSAL } from "../data/rehearsal.ts";
import { esc } from "./svg.ts";

export function plugStrip(): string {
  const r = REHEARSAL;
  const stops = r.stops
    .map(
      (s, i) =>
        `<li class="pl-stop" data-tone="${s.tone}" style="--i:${i}"><span class="pl-lamp" aria-hidden="true"></span><span class="pl-step label">${esc(s.label)}</span><span class="pl-says">${esc(s.says)}</span></li>`,
    )
    .join("");
  return `<div class="plug" data-plug>
  <ol class="pl-line" aria-label="One run of the kill test, in order">${stops}</ol>
  <dl class="pl-facts">
    <div><dt class="label">Killed</dt><dd>${r.killedAfter} s in, mid-write</dd></div>
    <div><dt class="label">Remote asked</dt><dd>${r.askedAfterKill} s after the kill</dd></div>
    <div><dt class="label">Side effects repeated</dt><dd class="ok">${r.repeated}</dd></div>
    <div><dt class="label">Modules lost</dt><dd class="ok">${r.lost}</dd></div>
  </dl>
  <div class="pl-act">
    <button class="btn primary" type="button" data-plug-run>Pull the plug</button>
    <pre class="code pl-cmd" data-copy><code>${esc(r.command)}</code></pre>
  </div>
  <p class="label pl-src">Run ${esc(r.ranAt)}, seed ${r.seed}, on the built-in fixtures, three repositories, A, B and C, each built to end its night a different way: merged, parked, refused. The remote and Tirion are local stand-ins: no key, no network. Run the same command and get the same kill.</p>
</div>`;
}

/** Plays the strip: lamps light in order, the line goes dark at the cut, then the night carries on. */
export function wirePlug(reduced: boolean, root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-plug]")) {
    const btn = el.querySelector<HTMLButtonElement>("[data-plug-run]");
    const stops = [...el.querySelectorAll<HTMLLIElement>(".pl-stop")];
    if (btn === null || stops.length === 0) continue;
    // Without script every lamp shows its colour; with it the lamps wait for the plug to be pulled.
    el.classList.add("armed");
    let timers: number[] = [];
    const clear = () => {
      for (const t of timers) window.clearTimeout(t);
      timers = [];
      el.classList.remove("dark", "played");
      for (const s of stops) s.classList.remove("lit");
    };
    btn.addEventListener("click", () => {
      clear();
      // On a phone the line sits below the button: bring it into view before the lamps light.
      if (window.innerWidth < 700)
        el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      el.classList.add("playing");
      if (reduced) {
        for (const s of stops) s.classList.add("lit");
        el.classList.add("played");
        return;
      }
      let at = 0;
      stops.forEach((s) => {
        const tone = s.dataset.tone;
        timers.push(window.setTimeout(() => s.classList.add("lit"), at));
        if (tone === "cut") {
          // The process is gone: the whole line goes dark for a moment before the restart.
          timers.push(window.setTimeout(() => el.classList.add("dark"), at + 250));
          at += 1700;
          timers.push(window.setTimeout(() => el.classList.remove("dark"), at - 100));
        } else at += 520;
      });
      timers.push(
        window.setTimeout(() => {
          el.classList.add("played");
          el.classList.remove("playing");
          btn.textContent = "Pull it again";
        }, at),
      );
    });
  }
}
