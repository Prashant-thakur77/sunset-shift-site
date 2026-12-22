import { type Night, type NightModule, STATIONS } from "../data/model.ts";
import { esc } from "./svg.ts";

const short = (repo: string) => repo.split("/").pop() ?? repo;

/** A module's name on the page: its repository, and its own name when the repository has several. */
export function moduleName(m: NightModule, siblings: number): string {
  const artifact = m.module.split(":").pop() ?? m.module;
  return siblings > 1 && artifact !== short(m.repo)
    ? `${short(m.repo)} · ${artifact}`
    : short(m.repo);
}

/** Every module's name, in the night's order. */
export function moduleNames(modules: NightModule[]): string[] {
  const count = new Map<string, number>();
  for (const m of modules) count.set(m.repo, (count.get(m.repo) ?? 0) + 1);
  return modules.map((m) => moduleName(m, count.get(m.repo) ?? 1));
}

const WORD: Record<NightModule["state"], string> = {
  merged: "merged",
  refused: "refused",
  parked: "parked",
  skipped: "skipped",
  running: "running",
  queued: "waiting",
};

function tally(at: { m: NightModule }[]): string {
  const n = new Map<string, number>();
  for (const { m } of at) n.set(WORD[m.state], (n.get(WORD[m.state]) ?? 0) + 1);
  return [...n].map(([word, c]) => `${c} ${word}`).join(", ");
}

/** What each station is, for a reader who has never seen a night. */
const ABOUT: readonly string[] = [
  "Modules wait here for their turn. One stays when a module it depends on did not make it.",
  "The module's behaviour is recorded on the old Java before anything changes.",
  "A fixed recipe makes the mechanical edits. No model is involved.",
  "Tirion fixes what the recipe could not. The tests are frozen while it works.",
  "The change is pushed and opened as a pull request.",
  "SonarQube scans the pull request. A failed gate stops it here.",
  "Gitar reviews the pull request and has to approve it.",
  "The last check runs the frozen tests and compares behaviour with the old build.",
  "Merged. Nothing reaches this station unless every check before it accepted the change.",
];

/**
 * The night as a line with nine stations and one lamp for each module, piled up where it stopped.
 * The stations are tabs: choosing one lists its modules below. `replay.ts` moves the lamps.
 */
export function yard(night: Night): string {
  const names = moduleNames(night.modules);
  const at = STATIONS.map((_, s) =>
    night.modules.flatMap((m, i) => (m.station === s ? [{ m, i }] : [])),
  );
  // Opens on the station furthest down the line that holds a module.
  const open = Math.max(
    0,
    at.findLastIndex((list) => list.length > 0),
  );
  const stations = STATIONS.map((name, s) => {
    const list = at[s] ?? [];
    const lamps = list
      .map(({ m, i }) => `<i class="yl" data-m="${i}" data-state="${m.state}"></i>`)
      .join("");
    return `<button class="yd-st${s === 0 ? " yd-yard" : ""}${s === STATIONS.length - 1 ? " yd-main" : ""}" type="button" role="tab" id="st-${s}" aria-controls="yd-panel-${s}" aria-selected="${s === open}" tabindex="${s === open ? 0 : -1}" data-station="${s}" aria-label="${name}: ${list.length === 0 ? "no module stopped here" : `${list.length} stopped here, ${tally(list)}`}"><span class="yd-pile" aria-hidden="true">${lamps}</span><span class="yd-foot" aria-hidden="true"><b class="yd-n">${list.length}</b><span class="yd-name">${name}</span></span></button>`;
  }).join("");
  const panels = STATIONS.map((name, s) => {
    const list = at[s] ?? [];
    const rows = list
      .map(
        ({ m, i }) =>
          `<li data-m="${i}"><i class="yl" data-state="${m.state}" aria-hidden="true"></i><span><b>${esc(names[i] ?? "")}</b> <span class="quiet">${WORD[m.state]}${m.cause === null ? "" : `: ${esc(m.cause)}`}</span></span></li>`,
      )
      .join("");
    return `<div class="yd-panel" role="tabpanel" id="yd-panel-${s}" aria-labelledby="st-${s}"${s === open ? "" : " hidden"} tabindex="0"><h2 class="h3">${name} <span class="quiet">· ${list.length}</span></h2><p>${ABOUT[s] ?? ""}</p>${list.length === 0 ? `<p class="quiet">No module ended the night here.</p>` : `<ol class="yd-list">${rows}</ol>`}</div>`;
  }).join("");
  return `<div class="yard" data-yard>
  <div class="yd-line" role="tablist" aria-label="Where each module stopped">${stations}</div>
  <div class="yd-ctl" role="group" aria-label="Replay the night">
    <button class="btn primary" type="button" data-replay="run">Play the night</button>
    <button class="btn" type="button" data-replay="step">Step</button>
    <label class="yd-scrub"><span class="vh">Time of night</span><input type="range" min="0" max="${night.log.length}" value="${night.log.length}" step="1" data-replay="scrub"></label>
    <output class="yd-time mono" data-replay="time">${esc((night.log.at(-1)?.ts ?? night.clockOut).slice(11, 16))} UTC</output>
  </div>
  <div class="yd-under">
    <div class="yd-panels">${panels}</div>
    <ol class="register mono" tabindex="0" aria-label="Log of night ${esc(night.epoch)}">${night.log
      .map(
        (l, i) =>
          `<li data-i="${i}"${l.m === null ? "" : ` data-m="${l.m}" data-to="${l.station}"`} data-state="${l.state}"><span class="quiet">${esc(l.ts.slice(11, 16))}</span> <span>${l.m === null ? esc(l.agent) : `<b>${esc(names[l.m] ?? "")}</b>`} ${esc(l.text)}</span></li>`,
      )
      .join("")}</ol>
  </div>
</div>`;
}
