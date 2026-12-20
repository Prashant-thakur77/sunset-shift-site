import { LEADS, leverMarkup } from "../art/lever.ts";
import { stamp } from "../art/stamp.ts";
import { esc } from "../art/svg.ts";
import { registerPlate, soakTally } from "../art/tally.ts";
import { board, type Section, sidingLabel } from "../art/track.ts";
import type { SiteData } from "../data/model.ts";
import { REHEARSAL } from "../data/rehearsal.ts";
import { buildFacts } from "./facts.ts";

export const STATIONS = [
  {
    name: "Scout",
    does: "Reads the repository: modules, build files, tests, the runtime it is stuck on.",
  },
  {
    name: "Dispatcher",
    does: "Plans tonight: which modules, in what order, within the budget and the time left.",
  },
  {
    name: "Characterizer",
    does: "Records how the old code behaves before anything changes, so the new code can be held to it.",
  },
  { name: "Codemod", does: "Applies the known recipes first. Mechanical changes need no model." },
  {
    name: "Migrator",
    does: "Hands what is left to Tirion, one module at a time. A second agent challenges the patch.",
  },
  {
    name: "Gatekeeper",
    does: "Opens the pull request and waits on the gates. Merges only when every one agrees.",
  },
  {
    name: "Clerk",
    does: "Writes the sunrise report: what merged, what was refused and why, what it cost.",
  },
] as const;

export const GATE_ROWS = [
  {
    code: "SQ",
    name: "SonarQube quality gate",
    line: "Coverage and issues on the new code. The gate itself can never be changed by the crew.",
  },
  {
    code: "GT",
    name: "Gitar review",
    line: "An independent review of every pull request. Blocking findings stop the merge.",
  },
  {
    code: "OR",
    name: "Frozen oracle",
    line: "The original tests, frozen. A patch that edits or weakens them is refused.",
  },
  {
    code: "BH",
    name: "Behaviour checks",
    line: "Recorded inputs replayed against old and new code. Different answers, no merge.",
  },
  {
    code: "RG",
    name: "Release gate",
    line: "For a patch the agent wrote, the tests run again on the target runtime at that exact commit.",
  },
  {
    code: "AP",
    name: "A person",
    line: "The first merge, and any change the crew has not yet earned the right to merge alone, waits for a yes in chat.",
  },
] as const;

function readout(data: SiteData): string {
  const n = data.night;
  if (n === null)
    return `<p class="readout label" data-readout><span>Java 8 → 17 or 21</span><span>Spring Boot 2 → 3</span><span>JUnit 4 → 5</span><span class="t-live">Next night 22:00 UTC</span></p>`;
  return `<p class="readout label" data-readout><span>Night ${esc(n.epoch)}</span><span>Clocked out ${esc(n.clockOut.slice(11, 16))}</span><span>${n.modules.length} modules</span><span class="s-merged">${n.counts.merged} merged</span><span class="s-refused">${n.counts.refused} refused</span><span class="s-parked">${n.counts.parked} parked</span></p>`;
}

/** Three numbers a visitor can check, read from the repository at build time. */
function heroProof(data: SiteData): string {
  const f = buildFacts(data);
  const kills = data.soak.length;
  const twice = data.soak.reduce((sum, k) => sum + k.repeated, 0);
  const controlTwice = data.control.reduce((sum, k) => sum + k.repeated, 0);
  const cell = (n: string, line: string, tone: string, against = "") =>
    `<li class="hp-c ${tone}"><span class="hp-n" data-hp-flap><span class="sr-only">${n}</span>${[...n].map((d) => `<span class="hfl" aria-hidden="true" data-d="${d}">${d}</span>`).join("")}</span><span class="hp-l">${line}</span>${against === "" ? "" : `<span class="hp-x">${against}</span>`}</li>`;
  return `<div class="hero-proof" data-intro><ul class="hp" aria-label="Checked so far">${cell(String(f.prs), "pull requests through the SonarQube gate", "t-merged")}${cell(String(f.gateFailed), "refused by it first, then fixed", "t-refused")}${cell(String(twice), `writes sent twice in ${kills} kills`, "t-merged", `Journal off: ${controlTwice} in ${data.control.length} kills`)}</ul><p class="hp-src label">Source: docs/build-journal.md, results/chaos.csv · <a class="link" href="/proof/">How to check →</a></p></div>`;
}

const REPLAY_ROWS: { label: string; state: Section["state"] }[] = REHEARSAL.stops
  .filter((s) => s.tone === "merged" || s.tone === "parked" || s.tone === "refused")
  .map((s) => ({ label: s.step.split(" · ")[0] ?? s.step, state: s.tone as Section["state"] }));

function heroBoard(data: SiteData): string {
  const n = data.night;
  const sections: Section[] =
    n === null
      ? // No night yet: light the board from the kill test's own log, the three fixture repositories.
        REPLAY_ROWS.map((r, i) => ({
          id: String(i + 1).padStart(2, "0"),
          label: r.label,
          state: r.state,
        }))
      : n.modules
          .slice(0, 10)
          .map((m, i) => ({
            id: String(i + 1).padStart(2, "0"),
            label: sidingLabel(m.module),
            state: m.state,
          }));
  const caption =
    n === null
      ? `Replay: kill test, ${REHEARSAL.ranAt.slice(0, 10)}, seed ${REHEARSAL.seed}, on the three fixture repositories, one module each. Killed mid-write, started again, nothing sent twice. A real night's log replaces this board after its first night.`
      : `Night ${n.epoch}, as logged. Green merged, red refused, yellow parked.`;
  const replay =
    n === null
      ? `<div class="hr-bar"><p class="hr-say" data-hero-say>${esc(`${REHEARSAL.stops.find((x) => x.tone === "merged")?.step ?? ""}: merged once. ${REHEARSAL.repeated} writes sent twice.`)}</p><button type="button" class="btn hr-again" data-hero-again>Replay</button></div>`
      : "";
  return `<figure class="hero-art"${n === null ? " data-hero-replay" : ""}>${board(sections, 620, { fontSize: 15, rowH: 54, cls: "board-d", sun: true })}${board(sections, 720, { fontSize: 25, rowH: 58, cls: "board-m", sun: true })}${replay}<figcaption class="label">${esc(caption)}</figcaption></figure>`;
}

export function home(data: SiteData): string {
  const f = buildFacts(data);
  const gates = GATE_ROWS.map((g, i) => {
    const person = g.code === "AP";
    const lamp = person ? "lv-lamp is-wait" : "lv-lamp";
    const state = person ? "waits for a yes" : "must show clear";
    return `<li class="lv" data-reveal style="--i:${i}"><div class="lv-badge"><span class="lv-no">${i + 1}</span><span class="lv-code">${g.code}</span><span class="${lamp}" role="img" aria-label="Lamp: ${state}"></span></div><h3 class="lv-name">${g.name}</h3><p class="quiet">${g.line}</p></li>`;
  }).join("");
  const leads = LEADS.map(
    (l) =>
      `<div data-lead-def="${l.code}"><dt class="plate-t"><span class="ld-lamp" aria-hidden="true"></span>${l.code} · ${l.name}</dt><dd>${l.says}</dd></div>`,
  ).join("");
  return `<main id="main">
<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-l">
    ${readout(data)}
    <h1 class="hero-t" data-split><span class="ln">Clock out at sunset.</span> <span class="ln">Wake up migrated.</span></h1>
    <div class="hero-sub">
      <p class="lead" data-intro>An overnight crew moves your code off end-of-life runtimes, one module at a time. It merges only what every check accepts. Everything else it refuses, and writes down why.</p>
      <div class="hero-cta" data-intro>
        ${
          data.night === null
            ? `<a class="btn primary" href="#home-lever">Pull the lever <span class="arrow" aria-hidden="true">↓</span></a>`
            : `<a class="btn primary" href="/watch/">Watch a night <span class="arrow" aria-hidden="true">→</span></a>`
        }
        <a class="btn" href="/run/">Run it on your repo</a>
      </div>
      <p class="hero-foot label"><span>Crew built on Omega, an agent framework</span><span>Migrations written by Tirion, a coding agent</span><span>Checked by SonarQube and Gitar review</span></p>
    </div>
    </div>
    <div class="hero-r">
    ${heroBoard(data)}
    ${heroProof(data)}
    </div>
  </div>
</section>

<section class="section" id="say-no" aria-labelledby="say-no-h">
  <div class="wrap">
    <div class="shead"><span class="label"><svg class="arm" viewBox="0 0 22 12" aria-hidden="true"><rect x="0" y="3" width="16" height="6" rx="1"/><circle cx="19" cy="6" r="3"/></svg>The interlock</span></div>
    <div class="split il-split">
      <div class="il-intro">
        <h2 class="h1" id="say-no-h" data-split>It is built to say no.</h2>
        <p class="lead">In a signal box, a lever cannot move until the levers it depends on have moved first. The plate above it names them. Sunset Shift merges the same way. Try it.</p>
      </div>
      ${leverMarkup("home-lever")}
      <dl class="leads-dl">${leads}</dl>
    </div>
  </div>
</section>

<section class="section" id="gates" aria-labelledby="gates-h">
  <div class="wrap">
    <div class="shead"><span class="label"><svg class="arm" viewBox="0 0 22 12" aria-hidden="true"><rect x="0" y="3" width="16" height="6" rx="1"/><circle cx="19" cy="6" r="3"/></svg>The gates</span></div>
    <h2 class="h1" id="gates-h" data-split>Five checks and a person between a patch and main.</h2>
    <div class="lv-line"><span class="lv-end label" aria-hidden="true">Patch</span><ol class="lv-frame" data-lv-frame aria-label="The six signals, in the order a patch meets them">${gates}</ol><span class="lv-end lv-main label" aria-hidden="true">Main</span></div>
    <p class="lv-key quiet"><span class="lv-k"><span class="lv-lamp" aria-hidden="true"></span> green: the check passed</span><span class="lv-k"><span class="lv-lamp is-wait" aria-hidden="true"></span> amber: waiting for a person</span><span class="lv-k">A merge needs all six.</span></p>
    <p><a class="btn" href="/gates/">Every gate, with a real refusal <span class="arrow" aria-hidden="true">→</span></a></p>
  </div>
</section>

<section class="section" id="plug" aria-labelledby="plug-h">
  <div class="wrap">
    <div class="shead"><span class="label"><svg class="arm" viewBox="0 0 22 12" aria-hidden="true"><rect x="0" y="3" width="16" height="6" rx="1"/><circle cx="19" cy="6" r="3"/></svg>Pull the plug</span></div>
    <h2 class="h1" id="plug-h" data-split>Kill it mid‑write. Nothing goes out twice.</h2>
    <div class="sec-split">
      <div>
        <p class="lead">Every outside write is journaled first, and after a restart the crew asks the remote before it sends anything again. Kill the night at any point: it carries on where it stopped.</p>
        <pre class="code keep" data-copy><code>${esc(REHEARSAL.command)}</code></pre>
        <p class="label">Runs on the built-in fixtures: no key, no network.</p>
        <p class="quiet cmd-note">That is one kill, seed ${REHEARSAL.seed}. The 20 kills in the tally came from <code>${esc(REHEARSAL.soakCommand)}</code>, and the control run from <code>${esc(REHEARSAL.controlCommand)}</code>. Both need no key either.</p>
        <p><a class="btn primary" href="/watch/#plug">Watch one run of it <span class="arrow" aria-hidden="true">→</span></a></p>
      </div>
      ${soakTally(data.journal, data.soak, data.control)}
    </div>
  </div>
</section>

<section class="section sunrise" data-ground-switch="dawn" aria-labelledby="sun-h">
  <div class="wrap">
    <div class="shead"><span class="label"><svg class="arm" viewBox="0 0 22 12" aria-hidden="true"><rect x="0" y="3" width="16" height="6" rx="1"/><circle cx="19" cy="6" r="3"/></svg>Sunrise</span></div>
    <h2 class="h1" id="sun-h" data-split>Built the same way it works.</h2>
    <div class="sec-split">
    <div>
    <p class="lead">The crew was built pull request by pull request, and each one had to pass the same SonarQube gate and Gitar review it now runs against your code. These numbers are read from the build journal.</p>
    <div class="stamps">${stamp("MERGED", `${f.prs} pull requests`)}${stamp("REFUSED", `SonarQube gate · ${f.gateFailed}`)}</div>
    <p class="ledger">${f.fixed} review and gate findings fixed before merge. Lowest coverage on new code at merge: ${f.minCov === null ? "not recorded" : `${f.minCov.toFixed(1)}%`}. Tirion's cost to build it, every run counted: $${f.usd.toFixed(2)}.</p>
    <p class="label">Source: docs/build-journal.md · read ${esc(data.generatedAt.slice(0, 10))}</p>
    <p><a class="btn" href="/proof/">The benchmark and its negative result <span class="arrow" aria-hidden="true">→</span></a></p>
    </div>
    ${registerPlate(f)}
    </div>
  </div>
</section>
</main>`;
}
