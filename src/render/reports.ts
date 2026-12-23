import { esc } from "../art/svg.ts";
import type { PullRequest, ReportsData, RunRecord } from "../data/reports.ts";
import { pageHead, sectionHead } from "./pages.ts";
import { REPO_URL } from "./site.ts";
import { nightStrip } from "./strip.ts";

const MONTHS =
  "January February March April May June July August September October November December";
const day = (iso: string) =>
  `${Number(iso.slice(8, 10))} ${MONTHS.split(" ")[Number(iso.slice(5, 7)) - 1] ?? ""}`;
const time = (iso: string) => iso.slice(11, 16);
const span = (r: RunRecord) =>
  r.from.slice(0, 10) === r.to.slice(0, 10)
    ? `${day(r.from)}, ${time(r.from)} to ${time(r.to)} UTC`
    : `${day(r.from)}, ${time(r.from)} to ${day(r.to)}, ${time(r.to)} UTC`;
const files = (epoch: string) => `${REPO_URL}/tree/main/runs/${epoch}`;
const n = (x: number) => x.toLocaleString("en-US");

function find(label: string, total: number, noun: string): string {
  return `<p class="find"><label><span class="label">${label}</span><input type="search" data-find autocomplete="off" spellcheck="false"></label><span class="label" data-found aria-live="polite">${n(total)} ${noun}</span></p>`;
}

function run(r: RunRecord): string {
  const c = r.counts;
  const tally =
    c === null
      ? ""
      : `<ul class="rn-c">${(["merged", "refused", "parked", "skipped"] as const)
          .map((k) => `<li class="rn-${k}"><b>${c[k]}</b> ${k}</li>`)
          .join("")}</ul>`;
  const main =
    r.report === null
      ? `<a class="btn primary" href="/reports/${r.epoch}/log/">Read the log</a>`
      : `<a class="btn primary" href="/reports/${r.epoch}/">Read the report</a><a class="btn" href="/reports/${r.epoch}/log/">Read the log</a>${r.epoch === ON_DISCORD ? `<a class="btn" href="/reports/${r.epoch}/#strip">In six pictures, or read aloud</a>` : ""}`;
  return `<li class="rn" id="run-${r.epoch}"><div><p class="label">Run ${r.epoch}</p><h3 class="h3">${span(r)}</h3></div>
  <div>${tally}<p>${r.greeting === null ? "This run is stored without a report. Its log and events are complete." : esc(r.greeting)}</p>
  <p class="btns">${main}</p>
  <p class="label rn-l">${r.issue === null ? "" : `<a class="link" href="${r.issue}">The report as a GitHub issue</a>`}<a class="link" href="${files(r.epoch)}">All files, ${n(r.events)} events</a></p></div></li>`;
}

function rows(list: readonly PullRequest[], fleet: boolean): string {
  return list
    .map(
      (p) =>
        `<li data-row><span class="pr-s pr-${p.state}">${p.state}</span><a class="link" href="${esc(p.url)}">${fleet ? `${esc(p.repo)} ` : ""}#${p.number}</a><span>${esc(p.title)}</span><time>${p.at.slice(0, 10)}</time></li>`,
    )
    .join("");
}

const count = (list: readonly PullRequest[], state: PullRequest["state"]) =>
  list.filter((p) => p.state === state).length;

export function reports(d: ReportsData): string {
  const lines = d.runs.reduce((sum, r) => sum + r.log.length, 0);
  const migrated = d.fleet.filter((p) => p.state === "merged" && p.title.startsWith("Migrate "));
  const proof: [string, string, string][] = [
    [
      "Every merged migration",
      "The SonarQube gate, new issues and coverage of each",
      "results/merged-sonar.csv",
    ],
    [
      "Called again after the merge",
      "Old and new build answered the same calls, or did not",
      "results/recheck.csv",
    ],
    ["200 kills", "Where each one landed and what was repeated", "results/chaos.csv"],
    [
      "What the checks refused",
      "Failed gates and Gitar findings, by pull request",
      "docs/EVIDENCE.md",
    ],
    [
      "Build journal",
      "What was found on each pull request and how it was fixed",
      "docs/build-journal.md",
    ],
    ["Tirion runs", "All runs that built the crew, with cost and result", "docs/tirion-runs.md"],
  ];
  return `<main id="main">
${pageHead("Reports and logs", "Read every night.", `Every stored run of the crew is here: ${d.runs.length} runs, ${n(lines)} log lines, ${d.own.length + d.fleet.length} pull requests. The failed runs are in the same list as the good ones.`)}
<section class="section" id="runs"><div class="wrap">
  ${sectionHead("The runs")}
  <h2 class="h2" data-split>What happened, run by run.</h2>
  <p class="lead">Each run has a date as its name, and no two can share one. On 23 December the crew ran several times in one day, so the later runs have the names of the days after it. The times beside them are when they really ran.</p>
  <ol class="rns">${d.runs.map(run).join("")}</ol>
</div></section>
<section class="section" id="fleet"><div class="wrap" data-list>
  ${sectionHead("Pull requests in the fleet")}
  <h2 class="h2" data-split>What the crew changed.</h2>
  <p class="lead">${d.fleet.length} pull requests in our forks of public Java repositories: ${count(d.fleet, "merged")} merged, ${count(d.fleet, "open")} still open. ${migrated.length} of the merged ones are migrations; the others add missing tests or repair a container image. Open one to see the patch, the SonarQube result and Gitar's review.</p>
  <p>The crew works on a branch named <code>sunset-base</code>, which holds each project at a commit from its Java 8 days. Some of the original projects have moved on by themselves since: para's own main branch is on Java 21 today. Its pull request here starts from 1.8 and ends at 17.</p>
  ${find("Find a repository or a title", d.fleet.length, "pull requests")}
  <ul class="prs" data-rows tabindex="0" aria-label="Pull requests in the fleet">${rows(d.fleet, true)}</ul>
</div></section>
<section class="section" id="crew"><div class="wrap" data-list>
  ${sectionHead("Pull requests of the crew itself")}
  <h2 class="h2" data-split>How the crew was built.</h2>
  <p class="lead">${d.own.length} pull requests in the main repository, ${count(d.own, "merged")} of them merged. Open one to see its SonarQube gate, its review and the change.</p>
  ${find("Find a title or a number", d.own.length, "pull requests")}
  <ul class="prs" data-rows tabindex="0" aria-label="Pull requests of the crew">${rows(d.own, false)}</ul>
</div></section>
<section class="section" id="records"><div class="wrap">
  ${sectionHead("The other records")}
  <h2 class="h2" data-split>Issues and results.</h2>
  <div class="sec-split">
  <div><h3 class="h3">Morning reports as GitHub issues</h3><ul class="recs">${d.issues.map((i) => `<li><a class="link" href="${esc(i.url)}">${esc(i.title)}</a><span class="quiet">issue #${i.number}, opened ${day(i.at)}</span></li>`).join("")}</ul></div>
  <div><h3 class="h3">Results and journals</h3><ul class="recs">${proof.map(([t, w, f]) => `<li><a class="link" href="${REPO_URL}/blob/main/${f}">${t}</a><span class="quiet">${w}</span></li>`).join("")}<li><a class="link" href="https://sonarcloud.io/project/overview?id=Prashant-thakur77_sunset-shift">SonarQube Cloud</a><span class="quiet">The project's gate, issues and coverage today</span></li><li><a class="link" href="https://night.prashantthakur.dev">Night Control</a><span class="quiet">The live board while the crew runs</span></li></ul></div>
  </div>
  <p class="label">Pull requests and issues read from GitHub on ${day(d.readAt)}, ${time(d.readAt)} UTC.</p>
</div></section>
</main>`;
}

function links(r: RunRecord, here: "report" | "log"): string {
  const other =
    here === "log"
      ? r.report === null
        ? ""
        : `<a class="btn" href="/reports/${r.epoch}/">The report</a>`
      : `<a class="btn" href="/reports/${r.epoch}/log/">The full log</a>`;
  const issue = r.issue === null ? "" : `<a class="btn" href="${r.issue}">GitHub issue</a>`;
  const chat =
    r.epoch === ON_DISCORD
      ? `<a class="btn" href="/reports/${r.epoch}/#discord">See it on Discord</a>`
      : "";
  return `<p class="btns"><a class="btn" href="/reports/">All runs</a>${other}${chat}${issue}<a class="btn" href="${files(r.epoch)}">Files on GitHub</a></p>`;
}

/** The run whose Discord messages were photographed. */
const ON_DISCORD = "2026-12-22";

function handover(r: RunRecord): string {
  if (r.epoch !== ON_DISCORD) return "";
  return `<section class="section" id="strip"><div class="wrap">
  ${sectionHead("The short version")}
  <h2 class="h2" data-split>One night in six pictures.</h2>
  <p class="lead">Drawn for this page. The times, files and figures are from the night's log and the SonarQube results. The speech is ours.</p>
  ${nightStrip()}
  <div class="note"><h3 class="h3">Or listen to it</h3><p>The figures the crew sent to Discord, read aloud by a computer voice. It takes 31 seconds. It was made for this page after the night. Next, the crew will send one to Discord with every report.</p><audio controls preload="none" src="/audio/morning-report.mp3" aria-label="The morning report, read aloud"></audio></div>
</div></section>`;
}

function discord(r: RunRecord): string {
  if (r.epoch !== ON_DISCORD) return "";
  return `<section class="section chat" id="discord"><div class="wrap">
  ${sectionHead("The same report on Discord")}
  <h2 class="h2" data-split>It was waiting in the chat.</h2>
  <p class="lead">The crew posts a short version of this report to its Discord channel when the run ends. What went wrong is in the first sentence, and a count of what needs a person comes right after it.</p>
  <img class="shot" src="/img/discord-report.png" alt="Discord message: 23 of 600 modules moved to Java 17, 65 things went wrong, 142 things need a person" width="1113" height="720">
  <h3 class="h3">During the night it asked first</h3>
  <p>Before its first merge into a repository the crew asks for a yes in the same channel. This is the request for para, after SonarQube had refused its first two patches.</p>
  <img class="shot" src="/img/discord-approval.png" alt="Discord message: approval needed to merge para, pull request 1, with the commands to approve or reject it" width="1330" height="347" loading="lazy">
</div></section>`;
}

export function reportPage(r: RunRecord): string {
  return `<main id="main">
${pageHead(`Report of run ${r.epoch}`, "The morning report.", `${span(r)}. ${r.epoch === ON_DISCORD ? "First the short version, then the page the crew wrote, word for word." : "This is the page the crew wrote, word for word."}`)}
${handover(r)}
<section class="section paper"><div class="wrap">
  ${links(r, "report")}
  <article class="rep">${r.report ?? ""}</article>
</div></section>
${discord(r)}
</main>`;
}

export function logPage(r: RunRecord): string {
  const line = (l: string) => {
    const m = /^(\d\d:\d\d)\s+(\S+)\s+(.*)$/.exec(l);
    if (m === null) return `<li data-row>${esc(l)}</li>`;
    const tone = /: merged\b/.test(m[3] ?? "")
      ? " lg-ok"
      : /: refused\b/.test(m[3] ?? "")
        ? " lg-no"
        : "";
    return `<li data-row class="lg${tone}"><time>${m[1]}</time><b>${esc(m[2] ?? "")}</b><span>${esc(m[3] ?? "")}</span></li>`;
  };
  return `<main id="main">
${pageHead(`Log of run ${r.epoch}`, "The whole log.", `${span(r)}. ${n(r.log.length)} lines, one for each step an agent took. Type an agent, a repository or a word such as refused.`)}
<section class="section"><div class="wrap" data-list>
  ${links(r, "log")}
  ${find("Find in the log", r.log.length, "lines")}
  <ol class="lgs" data-rows tabindex="0" aria-label="Log lines">${r.log.map(line).join("")}</ol>
</div></section>
</main>`;
}
