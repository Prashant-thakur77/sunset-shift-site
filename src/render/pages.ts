import { bufferStop } from "../art/buffer.ts";
import { capPlay } from "../art/cap.ts";
import { leverFrame } from "../art/frame.ts";
import { blockInstrument, coverageGauge, lineToken, stationClock } from "../art/instruments.ts";
import { killPoints } from "../art/kill.ts";
import { plugStrip } from "../art/plug.ts";
import { runStrip } from "../art/runs.ts";
import { stamp } from "../art/stamp.ts";
import { nightStrip } from "../art/strip.ts";
import { esc, prose } from "../art/svg.ts";
import { benchArms, killLedger, passingLedger, soakTally } from "../art/tally.ts";
import { board, type Section } from "../art/track.ts";
import { yard } from "../art/yard.ts";
import type { JournalEntry, SiteData } from "../data/model.ts";
import { REHEARSAL } from "../data/rehearsal.ts";
import { SCAN_SAMPLE } from "../data/scan.ts";
import { buildFacts } from "./facts.ts";
import { GATE_ROWS, STATIONS } from "./home.ts";
import { REPO_URL } from "./site.ts";

const pad2 = (n: number) => String(n).padStart(2, "0");

export function pageHead(label: string, title: string, lead: string, art = ""): string {
  return `<section class="phead${art === "" ? "" : " has-art"}"><div class="wrap phead-g">
  <div class="phead-t">
  <p class="label" data-intro>${label}</p>
  <h1 class="h1" data-split>${title}</h1>
  <p class="lead" data-intro>${lead}</p>
  </div>${art === "" ? "" : `\n  <div class="phead-art" data-intro>${art}</div>`}
</div></section>`;
}

/** A section label, set on a small signal-arm mark; numbering prefixes are dropped. */
export function sectionHead(label: string): string {
  const text = label.replace(/^Section \d+ · /, "");
  return `<div class="shead"><span class="label"><svg class="arm" viewBox="0 0 22 12" aria-hidden="true"><rect x="0" y="3" width="16" height="6" rx="1"/><circle cx="19" cy="6" r="3"/></svg>${text}</span></div>`;
}

/* ---------- How a night runs ---------- */
export function night(data: SiteData): string {
  const stations = STATIONS.map(
    (s, i) =>
      `<li class="st-stop" data-reveal><span class="st-plate"><span class="st-no">${pad2(i + 1)}</span>${s.name}</span><p class="quiet">${s.does}</p></li>`,
  ).join("");
  return `<main id="main">
${pageHead("How a night runs", "Clock out at 22:00. Sunrise at 05:00.", "The crew works inside a window you set, under a budget you set, one module at a time. When either runs out it stops cleanly and picks up the next night.", blockInstrument())}
<section class="section"><div class="wrap">
  ${sectionHead("Section 01 · The clock")}
  ${nightStrip(data.nightly?.start ?? "22:00", data.nightly?.end ?? "05:00", data.nightly?.timezone ?? "UTC")}
  <p class="label cap-src">Default window from config/nightly.json · UTC · change it to your own night</p>
</div></section>
<section class="section"><div class="wrap">
  ${sectionHead("Section 02 · The stations")}
  <h2 class="h2" data-split>Every module goes down the same line.</h2>
  <ol class="st-track" aria-label="The seven stations, in order">${stations}</ol>
</div></section>
<section class="section"><div class="wrap">
  ${sectionHead("Section 03 · Limits")}
  <h2 class="h2" data-split>It stops before you would.</h2>
  <dl class="facts">
    <div data-reveal><dt class="label">Modules a night, at most</dt><dd class="num">${data.nightly?.maxModules ?? "–"}</dd></div>
    <div data-reveal><dt class="label">Attempts per module</dt><dd class="num">${data.nightly?.maxAttempts ?? "–"}</dd></div>
    <div data-reveal><dt class="label">Soft stop, share of the cap</dt><dd class="num">80%</dd></div>
    <div data-reveal><dt class="label">Nights a module is carried over</dt><dd class="num">3</dd></div>
  </dl>
  <div class="sec-split">
  <div class="prose">
    <p>Budget caps come from <code>config/budget.json</code> and the <code>NIGHT_BUDGET_USD</code> and <code>REPO_BUDGET_USD</code> variables. When both set a cap, the lower one wins. When neither does, the crew refuses to start. There is no default cap.</p>
    <p>At 80% of the cap no new module starts. At 100% the module in flight stops at its next checkpoint. A module that runs out of attempts is parked with its reason and tried again on a later night, up to three nights, then retired.</p>
    <p>The first merge into any repository waits for a person. After five clean passes the crew earns the right to merge that kind of change on its own, and loses it again at the first refusal.</p>
    <p>A person's no is not the end. The crew reads the written reason in the same run and brings a new patch, marked as an answer to it. One pizza shop was refused four times before its fifth patch was merged: <a class="link" href="https://github.com/sunset-shift-fleet/pizzeria/pull/1">pizzeria#1</a>.</p>
  </div>
  ${capPlay()}
  </div>
</div></section>
<section class="section"><div class="wrap">
  ${sectionHead("Section 04 · Pulling the plug")}
  <h2 class="h2" data-split>Killed at any station, it still ends once.</h2>
  <div>
  <div class="prose">
    <p>Every outside write (a pushed branch, a pull request, a chat message, an email) goes through one function that writes a journal entry first and asks the remote afterwards whether it happened. A restart never sends the same thing twice.</p>
    <p>The test suite kills the night controller with <code>SIGKILL</code> at seven points and starts it again with the same night. Every module still ends exactly once and no write repeats. A supervisor restarts the crew at most five times in an hour, then stops and says so.</p>
  </div>
  <p class="btns"><a class="btn primary" href="/watch/#plug">See one run of it <span class="arrow" aria-hidden="true">→</span></a> <a class="btn" href="${REPO_URL}/blob/main/packages/crew/src/night.kill.test.ts">Read the kill test <span class="arrow" aria-hidden="true">→</span></a></p>
  </div>
  ${killPoints()}
</div></section>
</main>`;
}

/* ---------- The gates ---------- */
/** Refusals of the last two levers on the crew's own fleet; each is on the pull request it names. */
const FLEET_REFUSALS: Record<string, { repo: string; pr: number; found: string; next: string }> = {
  BH: {
    repo: "simulator-google-sheets",
    pr: 5,
    found:
      "The build was green and no test was lost, but the finished program starts on Java 8 and stops on Java 17.",
    next: "The evidence went back to Tirion, and the next patch starts on Java 17.",
  },
  RG: {
    repo: "tool",
    pr: 1,
    found:
      "The last run of the tests on the exact commit never finished: one of them calls a cloud service and waits without a limit.",
    next: "The module was refused after 30 minutes. Asked again the same day, the test finished, every check passed and it was merged.",
  },
};

function refusalFor(code: string, journal: JournalEntry[]): string {
  const pick = (test: (source: string, finding: string) => boolean) => {
    for (const e of journal) {
      const f = e.findings.find((x) => test(x.source, x.finding));
      if (f !== undefined) return { e, f };
    }
    return null;
  };
  const hit =
    code === "SQ"
      ? pick((s, f) => s.startsWith("SonarQube") && f.startsWith("Gate failed"))
      : code === "GT"
        ? pick((s) => /^Gitar, (bug|security)/.test(s))
        : code === "OR"
          ? pick((s, f) => /frozen/i.test(f) && !s.startsWith("SonarQube"))
          : null;
  const fleet = FLEET_REFUSALS[code];
  if (hit === null && fleet !== undefined) {
    return `<div class="refusal">${stamp("REFUSED", `${fleet.repo} #${fleet.pr}`)}<p>${esc(fleet.found)}</p><p class="quiet">What happened next: ${esc(fleet.next)}</p><a class="link label" href="https://github.com/sunset-shift-fleet/${fleet.repo}/pull/${fleet.pr}">${esc(fleet.repo)} · pull request #${fleet.pr}</a></div>`;
  }
  if (hit === null) return "";
  return `<div class="refusal">${stamp("REFUSED", `pull request #${hit.e.pr}`)}<p><strong>${esc(hit.f.source)}:</strong> ${prose(hit.f.finding)}</p><p class="quiet">What happened next: ${prose(hit.f.result || "see the journal")}</p><a class="link label" href="${esc(hit.e.url)}">Pull request #${hit.e.pr} · ${esc(hit.e.title)}</a></div>`;
}

/** The report of the long night, as it arrived in the channel. */
function discordReport(): string {
  return `<section class="section" id="morning"><div class="wrap">
  ${sectionHead("In the morning")}
  <div class="sec-split">
  <div><h2 class="h2" data-split>The report comes to you.</h2>
  <p class="lead">When the night ended at 05:10 UTC, the crew posted this to Discord. The first sentence says how much went wrong, and the message says what needs a person.</p>
  <p class="btns"><a class="btn primary" href="/reports/2026-12-22/">Read the full report</a><a class="btn" href="/reports/2026-12-22/#strip">In six pictures, or read aloud</a><a class="btn" href="/reports/">Every run</a></p></div>
  <img class="shot" src="/img/discord-report.png" alt="Discord message: 23 of 600 modules moved to Java 17, 65 things went wrong, 142 things need a person" width="1113" height="720" loading="lazy">
  </div>
</div></section>`;
}

export function gates(data: SiteData): string {
  const person = `<div class="refusal docket-ap"><p class="label">How the person is asked</p><p>The crew earns the right to merge a kind of change alone after five clean passes, and loses it at the first refusal. Until then it asks on Discord, with the pull request and the commit, and waits. This is the request for para, after SonarQube had refused its first two patches.</p><img class="shot" src="/img/discord-approval.png" alt="Discord message: approval needed to merge para, pull request 1, with the commands to approve or reject it" width="1330" height="347" loading="lazy"><p class="quiet">The answer is given on the dashboard with a token, or with the command in the message.</p><p class="quiet">On the lever above, that person is you: press the five check plates, then pull.</p></div>`;
  const blocks = GATE_ROWS.map((g, i) => {
    const card =
      g.code === "AP"
        ? person
        : refusalFor(g.code, data.journal) ||
          `<div class="docket" aria-label="No refusal logged yet"><span class="label">Refusal docket · ${g.code}</span><p>No refusal logged yet.</p><p class="quiet">The first time this lever holds a patch back on a real night, the pull request and the reason land here.</p></div>`;
    return `<article class="gate-b has-card" id="${g.code.toLowerCase()}" data-lead-def="${g.code}" data-reveal>
  <div class="gate-t">
  <p class="label">Lever ${pad2(i + 1)} / 06</p>
  <h2 class="h2"><span class="row-code plate-t">${g.code}</span> ${g.name}</h2>
  <p class="lead">${g.line}</p>
  </div>
  ${card}
</article>`;
  }).join("");
  return `<main id="main">
${pageHead("The gates", "Nothing merges on one opinion.", "Five checks and a person stand between a patch and main. None of them is the agent that wrote the patch, and none of them can be loosened by it. Pick a lever to read what its gate checks and what it has refused.", leverFrame(GATE_ROWS.map((g) => ({ code: g.code, name: g.name, refused: g.code !== "AP" && refusalFor(g.code, data.journal) !== "" }))))}
<section class="section"><div class="wrap">${sectionHead("Six levers: five checks and a person")}
  <h2 class="h2" data-split>Each lever, and what it has refused.</h2>
  ${blocks}</div></section>
</main>`;
}

/* ---------- Proof (dawn) ---------- */
export function proof(data: SiteData): string {
  const f = buildFacts(data);
  const read = esc(data.generatedAt.slice(0, 10));
  const kills = data.soak.length;
  const twice = data.soak.reduce((sum, k) => sum + k.repeated, 0);
  const controlTwice = data.control.reduce((sum, k) => sum + k.repeated, 0);
  return `<main id="main">
${pageHead("Proof", "Numbers, with where they came from.", "Every number on this page is read from a file in the repository when the site is built. If a number is not there yet, the page says so instead of guessing.", soakTally(data.journal, data.soak, data.control))}
<section class="section"><div class="wrap">
  ${sectionHead("Section 01 · Pull the plug")}
  <h2 class="h2" data-split>${kills} forced crashes. ${twice} duplicate writes.</h2>
  <div class="sec-split">
  <div>
  <div class="prose">
    <p>The soak kills the whole crew, one of its agents, or the Tirion worker under it, before, during or after an outside write, at a moment drawn from a seed. After every kill the same night starts again. After a restart, the crew's reconcile step asks the remote before it sends anything a second time. The control run turns that step off, and repeats ${controlTwice} writes in ${data.control.length} kills.</p>
    <p>You can run one kill yourself. It uses the built-in fixtures, a local remote and a stand-in for Tirion: no key, no network.</p>
  </div>
  <pre class="code keep" data-copy><code>${esc(REHEARSAL.command)}</code></pre>
  <dl class="kill-key" aria-label="The kill tests on this site">
    <div><dt>Single kill</dt><dd>One kill, seed ${REHEARSAL.seed}: the command above, and the replay on the home page. ${REHEARSAL.repeated} writes sent twice.</dd></div>
    <div><dt>Soak</dt><dd>${kills} kills, one per seed: <code>${esc(REHEARSAL.soakCommand)}</code>, then <code>${esc(REHEARSAL.soakMore)}</code>. ${data.soak.filter((k) => k.moment === "during").length} landed during a write and ${data.soak.filter((k) => k.moment === "after").length} just after one; the rest before any write. ${twice} writes sent twice.</dd></div>
    <div><dt>Control</dt><dd>${data.control.length} kills with the reconcile step off: <code>${esc(REHEARSAL.controlCommand)}</code>. ${controlTwice} writes sent twice.</dd></div>
    <div><dt>In real use</dt><dd>On real GitHub with real Tirion, the crew's process ended twice in the middle of one day run. Five modules went on from their checkpoints, and each of the 142 outside writes is recorded once. A small sample, with a person at hand: <a class="link" href="${REPO_URL}/blob/main/docs/chaos.md#two-real-restarts">how to check it</a>.</dd></div>
    <div><dt>Kill points</dt><dd>7 kills at fixed points of a write, in the test suite: <code>packages/crew/src/night.kill.test.ts</code>. Every module ends once.</dd></div>
  </dl>
  <p class="label">Source: results/chaos.csv, results/chaos-control.csv · read ${read}</p>
  </div>
  ${killLedger(data.soak, data.control)}
  </div>
</div></section>
<section class="section"><div class="wrap">
  ${sectionHead("Section 02 · How it was built")}
  <h2 class="h2" data-split>The gate refused us too.</h2>
  <div class="sec-split">
  <dl class="facts">
    <div data-reveal><dt class="label">Code pull requests merged through the gate</dt><dd class="num">${f.prs}</dd></div>
    <div data-reveal><dt class="label">Times the SonarQube gate refused our own code first</dt><dd class="num">${f.gateFailed}</dd></div>
    <div data-reveal><dt class="label">Lowest coverage on new code at merge</dt><dd class="num">${f.minCov === null ? "–" : `${f.minCov.toFixed(1)}%`}</dd></div>
    <div data-reveal><dt class="label">Tirion runs, failed ones included</dt><dd class="num">${f.runs}</dd></div>
    <div data-reveal><dt class="label">Tirion cost to build it, every run counted</dt><dd class="num">$${f.usd.toFixed(2)}</dd></div>
  </dl>
  <div class="proof-gauge" data-reveal>${coverageGauge(f.minCov, f.prs)}</div>
  </div>
  <p class="label">Source: docs/build-journal.md, docs/tirion-runs.md · read ${read}</p>
  <p><a class="btn" href="/built/">Every pull request <span class="arrow" aria-hidden="true">→</span></a></p>
</div></section>
<section class="section"><div class="wrap">
  ${sectionHead("Section 03 · The benchmark")}
  <h2 class="h2" data-split>Twenty repositories, drawn by a seed.</h2>
  <div class="sec-split">
  <div>
  <div class="prose">
    <p>The sample is drawn with a published seed from the Java 8 repositories of MigrationBench's selected set, leaving out any whose licence does not allow forking. Three setups run on the same checkouts, time limits and cost limits: the recipes alone, one Tirion run without the crew, and Sunset Shift. MigrationBench's own evaluator scores all three; the crew never grades itself.</p>
  </div>
  ${benchNote(data, read)}
  </div>
  ${benchArms(20, data.bench)}
  </div>
</div></section>
${afterGreen(data, read)}
</main>`;
}

/** What the crew's own checks add to a green benchmark, and what a second look at the merges showed. */
function afterGreen(data: SiteData, read: string): string {
  if (data.passing.length === 0) return "";
  const judged = data.passing.filter((p) => p.outcome !== "not_judged");
  const broken = judged.filter((p) => p.reason.startsWith("framework_too_old"));
  const again = data.recheck;
  return `<section class="section"><div class="wrap">
  ${sectionHead("Section 04 · After the green build")}
  <h2 class="h2" data-split>Green, and it does not start.</h2>
  <div class="sec-split">
  <div>
  <div class="prose">
    <p>A benchmark counts a migration as passed when it builds and keeps its tests. The patches it accepted went through the crew's checks too, by a plan written before the first result. Of the ${judged.length} that could be judged, ${broken.length} have a green build and an application that no longer starts on Java 17.</p>
    ${again === null ? "" : `<p>The crew's own merges get the same look. The old code on Java 8 and the merged code on Java 17 were called ${again.calls.toLocaleString("en")} times with the same arguments, in the ${again.repos} repositories merged on the night of 22 December. ${again.same} answer the same, ${again.different.length} differ and ${again.repos - again.same - again.different.length} have nothing the check can call. The README says how the ${again.different.length} differ.</p>`}
  </div>
  <pre class="code keep" data-copy><code>pnpm sunset recheck owner/name --base SHA --head SHA</code></pre>
  <p class="label">Source: results/passing-patches-fresh-3-ABD.csv, results/recheck.csv · read ${read}</p>
  </div>
  ${passingLedger(data.passing)}
  </div>
</div></section>`;
}

/** What the benchmark has shown so far, in words, from the results file. */
function benchNote(data: SiteData, read: string): string {
  const [a, b, d] = data.bench;
  if (a === undefined || b === undefined || (a.repos === 0 && b.repos === 0))
    return `<div class="pending" data-reveal>${stamp("PARKED", `not run as of ${read}`)}<p>The benchmark has not run yet. Its results, the interval over repositories and the measure where Sunset Shift does worst appear here when <code>results/</code> holds them.</p></div>`;
  const lost = [...new Set([...a.unscorable, ...b.unscorable])];
  const dDone = d !== undefined && d.repos > 0;
  const maxNone = a.passedMaximal + b.passedMaximal + (dDone ? (d?.passedMaximal ?? 0) : 0) === 0;
  return `<div class="prose bench-now" data-reveal>
    <p>Scored by MigrationBench's evaluator: the recipes alone pass minimal migration on ${a.passed} of ${a.scored} repositories, and one Tirion run on ${b.passed} of ${b.scored}, for $${b.usd.toFixed(2)}. ${dDone ? `Sunset Shift finishes the fewest: ${d?.passed} of ${d?.scored}. It hands over a migration only after its own checks pass, and on this sample it had ${d?.passed} ready. The README says where the others stopped.` : "Sunset Shift's own arm has not run yet; its row fills in when it does."}${maxNone ? " No arm passes maximal migration, which also asks for every dependency at the versions MigrationBench lists, on any repository." : ""}</p>
    ${lost.length > 0 ? `<p class="quiet">${lost.map((r) => `<code>${esc(r)}</code>`).join(", ")} could not be scored in every setup: a base commit that is no longer on GitHub, or a run that could not start.</p>` : ""}
    <p class="label">Source: results/eval-fresh-3-ABD.csv · read ${read}</p>
  </div>`;
}

/* ---------- Watch a night ---------- */
const WAITING: Section[] = Array.from({ length: 4 }, (_, i) => ({
  id: pad2(i + 1),
  label: "waiting",
  state: "queued",
}));
export function watch(data: SiteData): string {
  const n = data.night;
  if (n === null)
    return `<main id="main">
${pageHead("Watch a night", "No night has run yet.", "This page replays a real night from its log: every module, every refusal, in order. The first real night has not been logged, so there is nothing to replay, and nothing here is staged.", stationClock("22:00", "05:00", "UTC"))}
<section class="section" id="plug"><div class="wrap">
  ${sectionHead("Until then · pull the plug")}
  <h2 class="h2" data-split>One kill, replayed from its log.</h2>
  <p class="lead">This is one real run of the kill test, read from its own log. The crew was killed while it opened a pull request. When the same night started again it asked the remote first, found the pull request already open, and did not send it twice.</p>
  ${plugStrip()}
</div></section>
<section class="section"><div class="wrap">
  ${sectionHead("After the first night")}
  <h2 class="h2" data-split>The board waits for a real log.</h2>
  <div class="sec-split">
  <p class="lead">The board and the log replace this page. Each module's section lights as the log reaches it: amber while it runs, then green, red or yellow. Hold, step or run the night one event at a time.</p>
  <figure class="board-wait" aria-label="The empty board, before any night has run">${board(WAITING, 720, { fontSize: 14, rowH: 40, cls: "board-d" })}${board(WAITING, 720, { fontSize: 27, rowH: 60, cls: "board-m" })}<figcaption class="label">Unlit until a night's log exists. Nothing on this board is invented.</figcaption></figure>
  </div>
</div></section>
</main>`;
  const hours = n.sunrise === null ? "" : ` and ended at ${esc(n.sunrise.slice(11, 16))}`;
  return `<main id="main">
${pageHead("Watch a night", `Night ${esc(n.epoch)}, as it happened.`, `The crew opened at ${esc(n.clockOut.slice(11, 16))} UTC${hours}, with nobody at the desk. ${n.modules.length} modules set out: ${n.counts.merged} merged, ${n.counts.refused} refused, ${n.counts.parked} parked, ${n.counts.skipped} needed no change. Every lamp below is one module, standing where it stopped.`, stationClock("22:00", "05:00", "UTC"))}
<section class="section watch" data-night><div class="wrap">
  ${yard(n)}
  <p class="yd-src label">Read from <a class="link" href="${REPO_URL}/blob/main/runs/${esc(n.epoch)}/events.jsonl">runs/${esc(n.epoch)}/events.jsonl</a> · <a class="link" href="/reports/${esc(n.epoch)}/">The morning report the crew wrote</a> · <a class="link" href="/reports/${esc(n.epoch)}/log/">The full log</a></p>
</div></section>
${esc(n.epoch) === "2026-12-22" ? discordReport() : ""}
<section class="section" id="plug"><div class="wrap">
  ${sectionHead("Pull the plug")}
  <h2 class="h2" data-split>One kill, replayed from its log.</h2>
  <p class="lead">This is one real run of the kill test, read from its own log. The crew was killed while it opened a pull request. When the same night started again it asked the remote first, found the pull request already open, and did not send it twice.</p>
  ${plugStrip()}
</div></section>
</main>`;
}

/* ---------- Run it ---------- */
export function run(_data: SiteData): string {
  const plate = (what: string, why: string, by: string) =>
    `<li class="nv-plate" data-reveal><span class="nv-co">Sunset Shift · notice</span><h3 class="nv-h">${what}</h3><p>${why}</p><span class="nv-by">By order · ${by}</span></li>`;
  return `<main id="main">
${pageHead(
  "Run it",
  "Your repository, tonight.",
  "Try the kill test first: four commands, no keys, no network, about two minutes. Then scan your own repository to see what a night would do, and set a cap.",
  `<div class="run-hero"><pre class="code keep" data-copy><code>git clone ${REPO_URL}
cd sunset-shift
pnpm install --frozen-lockfile
scripts/judge-kill.sh --seed 12</code></pre></div>`,
)}
<section class="section run-sec"><div class="wrap">
  ${sectionHead("Section 01 · Try it with no keys")}
  <h2 class="h2" data-split>Try to break it yourself.</h2>
  <div class="sec-split">
  <div class="prose">
    <p>This runs one night on the built-in fixtures against a local stand-in for GitHub and for Tirion, kills the whole crew at a moment drawn from the seed, starts the same night again, and prints what happened. It exits with 1 if a write went out twice, a finished step ran again, or a module was lost.</p>
    <p class="label">Needs Node 22.18 or later and pnpm 12. No pnpm yet? <code>npm install -g pnpm@12</code></p>
  </div>
  ${lineToken("scripts/judge-kill.sh --seed 12")}
  </div>
</div></section>
<section class="section run-sec" id="scan"><div class="wrap">
  ${sectionHead("Section 02 · Look before you start")}
  <h2 class="h2" data-split>See tonight's work order first.</h2>
  <div class="sec-split">
  <div class="prose">
    <p>Give the scan a folder or a public GitHub repository. It reads the POM files and the sources and prints what a night would do: each module in the order it would be taken, which ones have tests to hold the new code to, and what is known to break on Java 17.</p>
    <p>It needs no keys, no config and no model. It runs nothing from the repository, and it changes and sends nothing.</p>
    <pre class="code" data-copy><code>npx sunset-shift scan owner/name</code></pre>
    <p>Run it in any folder except a clone of Sunset Shift itself. In there, npm takes the clone for the package, and the command is <code>pnpm sunset scan owner/name</code>.</p>
    <p>On GitHub, two lines in a workflow put the same work order on the run's summary page. No secret needed.</p>
    <pre class="code keep" data-copy><code>- uses: actions/checkout@v7
- uses: Prashant-thakur77/sunset-shift@main</code></pre>
  </div>
  <figure class="scan-out"><pre class="code" tabindex="0" aria-label="Output of the scan"><code>${esc(SCAN_SAMPLE.text)}</code></pre><figcaption class="label">Real output for <a class="link" href="https://github.com/${esc(SCAN_SAMPLE.repo)}">${esc(SCAN_SAMPLE.repo)}</a></figcaption></figure>
  </div>
</div></section>
<section class="section run-sec"><div class="wrap">
  ${sectionHead("Section 03 · On your own repository")}
  <h2 class="h2" data-split>Three steps, then clock out.</h2>
  <p class="lead">You need JDK 8 and 17, a GitHub token for the repositories you list, a SonarQube Cloud project, Gitar on the repository, and an Anthropic API key for Tirion.</p>
  <ol class="run-steps">
    <li data-reveal><h3 class="rs-h"><span class="rs-no">1</span>Fill in the keys</h3><pre class="code" data-copy><code>cp .env.example .env   # then fill in the values</code></pre></li>
    <li data-reveal><h3 class="rs-h"><span class="rs-no">2</span><span>List what to migrate in <code>config/roster.yml</code></span></h3><pre class="code keep" data-copy><code>repos:
  - repo: your-org/billing-service
    packs: [java17, junit5]
    skipModules: [legacy-reports]</code></pre></li>
    <li data-reveal><h3 class="rs-h"><span class="rs-no">3</span>Set a cap and start the night</h3><pre class="code" data-copy><code>NIGHT_BUDGET_USD=25 REPO_BUDGET_USD=10 pnpm sunset night --epoch $(date +%F)</code></pre>
    <p class="quiet">No cap, no night: the command refuses to start without one. <code>pnpm sunset status</code> shows where the night is; <code>pnpm dashboard</code> opens the live board on your machine.</p></li>
  </ol>
</div></section>
<section class="section"><div class="wrap">
  ${sectionHead("Section 04 · What it will never do")}
  <h2 class="h2" data-split>The crew will never</h2>
  <ul class="never">
    ${plate("Change the quality gate", "The gate lives in SonarQube Cloud. The crew reads its verdict and has no way to set it.", "the gate's owner, in SonarQube Cloud")}
    ${plate("Edit your frozen tests", "The original tests are frozen before the first change. A patch that edits them is refused.", "packages/tools/src/guard/frozen-paths.ts")}
    ${plate("Spend past the cap", "The lower of the two caps wins, and the night stops at it.", "packages/core/src/budget.ts")}
    ${plate("Merge without the checks", "Every merge needs the gate, the review, the oracle and the behaviour checks.", "packages/crew/src/agents/gatekeeper.ts")}
  </ul>
</div></section>
</main>`;
}

/* ---------- How it was built ---------- */
/** One bar per pull request, oldest first: SonarQube coverage on new code against the 80% gate. */
function stripSvg(rows: readonly JournalEntry[], w: number, every: number, cls: string): string {
  const h = 190;
  const top = 18;
  const base = 130;
  const lo = 60;
  const y = (v: number) => base - ((Math.max(v, lo) - lo) / (100 - lo)) * (base - top);
  const lm = w < 600 ? 50 : 40;
  const step = (w - lm - 4) / rows.length;
  const bw = Math.min(26, step * 0.6);
  const bars = rows
    .map((e, i) => {
      const x = lm + i * step + (step - bw) / 2;
      const by = e.coverage === null ? base : y(e.coverage);
      const bar =
        e.coverage === null
          ? `<rect x="${x.toFixed(1)}" y="${(base - 14).toFixed(1)}" width="${bw.toFixed(1)}" height="14" fill="none" stroke="var(--line-strong)" stroke-dasharray="2 2"/>`
          : `<rect x="${x.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${(base - by).toFixed(1)}" fill="var(--amber)"/>`;
      const capY = e.coverage === null ? base - 23 : by - 9;
      const cap = e.gateFailed
        ? `<rect x="${(x - 2).toFixed(1)}" y="${capY.toFixed(1)}" width="${(bw + 4).toFixed(1)}" height="5" fill="var(--refused)"/>`
        : "";
      const lastBar = i === rows.length - 1;
      const label =
        lastBar || (i % every === 0 && i < rows.length - 1 - every)
          ? `<text x="${(lastBar ? x + bw : x + bw / 2).toFixed(1)}" y="${base + 18}" text-anchor="${lastBar ? "end" : "middle"}" class="cs-t">${e.pr}</text>`
          : "";
      return `<g>${bar}${cap}${label}</g>`;
    })
    .join("");
  const gate = y(80);
  const min = Math.min(...rows.map((e) => e.coverage ?? 100));
  const stated = rows.filter((e) => e.coverage !== null).length;
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Coverage on new code at merge for ${stated} of ${rows.length} pull requests, lowest ${min.toFixed(1)}%, against the 80% gate">
    <line x1="${lm - 6}" x2="${w}" y1="${gate.toFixed(1)}" y2="${gate.toFixed(1)}" stroke="var(--text)" stroke-dasharray="4 4" stroke-width="1"/>
    <text x="0" y="${(gate + 4).toFixed(1)}" class="cs-t">80%</text>
    <text x="0" y="${(top + 4).toFixed(1)}" class="cs-t">100%</text>
    ${bars}
  </svg>`;
}

function coverageStrip(journal: readonly JournalEntry[]): string {
  const rows = [...journal].sort((a, b) => a.pr - b.pr);
  if (!rows.some((e) => e.coverage !== null)) return "";
  return `<figure class="cov-strip">
  ${stripSvg(rows, 1200, 1, "cs-d")}${stripSvg(rows, 400, 6, "cs-m")}
  <figcaption class="label">Coverage on new code at merge, by pull request. The dashed line is the SonarQube gate. A red cap means the gate refused that pull request first; an empty box means its journal entry does not state the figure.</figcaption>
</figure>`;
}

export function built(data: SiteData): string {
  const f = buildFacts(data);
  const entries = data.journal
    .toSorted((a, b) => b.pr - a.pr)
    .map((e) => {
      const rows = e.findings
        .map(
          (x) =>
            `<tr><th scope="row">${esc(x.source)}</th><td data-col="Finding">${prose(x.finding)}</td><td data-col="Result">${prose(x.result)}</td></tr>`,
        )
        .join("");
      const flag = e.gateFailed
        ? `<span class="chip s-refused">Gate refused first</span>`
        : `<span class="chip s-merged">Merged</span>`;
      const fill =
        e.coverage === null ? 0 : Math.max(0, Math.min(100, ((e.coverage - 60) / 40) * 100));
      const cov =
        e.coverage === null
          ? `<span class="m-cov none" title="The gate result is in the journal; the coverage figure was not written down"><i aria-hidden="true"></i>not noted</span>`
          : `<span class="m-cov${e.gateFailed ? " refused" : ""}"><i aria-hidden="true"><b style="width:${fill.toFixed(1)}%"></b></i>${e.coverage.toFixed(1)}%</span>`;
      const meta = [
        cov,
        `<span class="m-usd">${e.tirion === null ? "–" : `$${e.tirion.usd.toFixed(2)}`}</span>`,
        `<span class="m-find">${e.findings.length} ${e.findings.length === 1 ? "finding" : "findings"}</span>`,
      ].join("");
      const table =
        rows === ""
          ? ""
          : `<div class="tbl"><table><thead><tr><th scope="col">Source</th><th scope="col">Finding</th><th scope="col">Result</th></tr></thead><tbody>${rows}</tbody></table></div>`;
      const note =
        e.note === ""
          ? ""
          : `<p class="quiet">${e.tirion === null ? "" : `Tirion: ${e.tirion.runs} runs. `}${prose(e.note)}</p>`;
      return `<details class="entry">
  <summary><span class="entry-no num">#${e.pr}</span><span class="entry-title">${prose(e.title)}</span><span class="entry-meta">${meta}</span>${flag}</summary>
  <div class="entry-body">${table}${note}<a class="link label" href="${esc(e.url)}">Open pull request #${e.pr}</a></div>
</details>`;
    })
    .join("");
  return `<main id="main">
${pageHead("How it was built", "Built the same way it works.", `Every code change to the crew was written by Tirion and merged only after the SonarQube gate and a Gitar review. Docs and this site are not counted here. ${f.prs} code pull requests so far, newest first. Open one to see what the checks found and how it was fixed.`)}
<section class="section"><div class="wrap">
  ${runStrip(data.runs)}
  ${coverageStrip(data.journal)}
  <div class="prose">
    <p><strong>Where it does worse.</strong> On twenty benchmark repositories drawn before any setup ran on them, the crew finishes fewer migrations than one Tirion run alone. The Proof page has the scores.</p>
  </div>
  <div class="entries">${entries}</div>
</div></section>
</main>`;
}

/* ---------- 404 ---------- */
export function notFound(_data: SiteData): string {
  return `<main id="main">
<section class="phead nf"><div class="wrap nf-g">
  <div class="nf-t">
  <p class="label">404 · Section not on the board</p>
  <h1 class="h1">This line goes nowhere.</h1>
  <div class="bigclock held" aria-hidden="true"><span class="num">00<i></i>00</span></div>
  <p class="lead">The page you asked for is not on the board. It may have been parked.</p>
  <p class="hero-cta"><a class="btn primary" href="/">Back to the start <span class="arrow" aria-hidden="true">→</span></a><a class="btn" href="/watch/">Watch a night</a></p>
  </div>
  <div class="nf-art">${bufferStop()}</div>
</div></section>
</main>`;
}
