import { horizonMarkup } from "../art/horizon.ts";
import { LEADS, leverMarkup } from "../art/lever.ts";
import { stamp } from "../art/stamp.ts";
import { esc } from "../art/svg.ts";
import { registerPlate, soakTally } from "../art/tally.ts";
import { timeCard, totalSeconds } from "../art/timecard.ts";
import type { SiteData } from "../data/model.ts";
import { REHEARSAL } from "../data/rehearsal.ts";
import { siblings } from "./docs.ts";
import { buildFacts } from "./facts.ts";
import { rack, SONAR_URL } from "./stack.ts";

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
    name: "Original tests",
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
    line: "The first merge, and any change the crew has not yet earned the right to merge alone, waits for a yes, asked for on Discord.",
  },
] as const;

function readout(data: SiteData): string {
  const n = data.night;
  if (n === null)
    return `<p class="readout label" data-readout><span>Java 8 → 17 or 21</span><span>Spring Boot 2 → 3</span><span>JUnit 4 → 5</span><span class="t-live">Next night 22:00 UTC</span></p>`;
  return `<p class="readout label" data-readout><a class="link" href="/watch/">Last night, ${esc(n.epoch)}</a><span>Clocked out ${esc(n.clockOut.slice(11, 16))}</span><span>${n.modules.length} modules</span><span class="s-merged">${n.counts.merged} merged</span><span class="s-refused">${n.counts.refused} refused</span><span class="s-parked">${n.counts.parked} parked</span></p>`;
}

/** Three numbers a visitor can check, read from the repository at build time. */
function heroProof(data: SiteData): string {
  const f = buildFacts(data);
  const kills = data.soak.length;
  const twice = data.soak.reduce((sum, k) => sum + k.repeated, 0);
  const controlTwice = data.control.reduce((sum, k) => sum + k.repeated, 0);
  const atWrite = (k: { moment: string }) => k.moment === "during" || k.moment === "after";
  const hit = data.soak.filter(atWrite).length;
  const controlHit = data.control.filter(atWrite).length;
  const cell = (n: string, line: string, tone: string, against = "") =>
    `<li class="hp-c ${tone}"><span class="hp-n" data-hp-flap><span class="sr-only">${n}</span>${[...n].map((d) => `<span class="hfl" aria-hidden="true" data-d="${d}">${d}</span>`).join("")}</span><span class="hp-l">${line}</span>${against === "" ? "" : `<span class="hp-x">${against}</span>`}</li>`;
  return `<div class="hero-proof" data-intro><ul class="hp" aria-label="Checked so far">${cell(String(twice), `duplicate pull requests or messages in ${kills} forced crashes, ${hit} of them during or just after a write`, "t-merged", `With the reconcile step off: ${controlTwice} duplicates in the ${controlHit} crashes that hit a write`)}${cell(String(data.evidence?.prs ?? f.prs), "merged pull requests built this crew, every one scanned by SonarQube", "t-merged")}${cell(String(data.evidence?.gateFailed ?? f.gateFailed), "of them failed its quality gate before they merged", "t-refused")}</ul><p class="hp-src label">Source: results/chaos.csv, docs/EVIDENCE.md · <a class="link" href="/proof/">How to check →</a></p></div>`;
}

const FAQ: { q: string; a: string }[] = [
  {
    q: "Can it edit my tests to make them pass?",
    a: "No. The original tests are frozen before any change. A hook refuses edits to them while Tirion works, and the Challenger checks them again afterwards. A patch that deletes an assertion, skips a test or swaps an expected value is refused by name.",
  },
  {
    q: "Will it merge something broken?",
    a: "A module merges only when SonarQube, Gitar, the frozen tests, the behaviour checks and the release gate all accept the same commit. The first merge into a repository also waits for a person. Everything else is refused, and the reason goes into the morning report. Those checks are not enough yet: on the night of 22 December they accepted 11 patches that turned out broken when the programs were run. All 11 were refused before the merge, and most of what was missed is a check now. On this fleet the owner gave the first of those yeses and the project's coding assistant gave the rest for the owner; the journal lists every one with its reason. When a person refuses a patch, the crew reads why and comes back with another one.",
  },
  {
    q: "What does it cost?",
    a: "You set the cap, and the crew refuses to start without one. It stops starting new modules at 80% of the cap. Mechanical changes are made by recipes and cost nothing; only what the recipes leave goes to Tirion.",
  },
  {
    q: "What leaves my machine?",
    a: "The commands Tirion runs have no network and work in a disposable copy of the repository. Tirion itself sends the code it works on to its model. Pushes, pull requests, comments and chat messages go out through one gateway that records each of them.",
  },
  {
    q: "What if the machine dies in the middle of the night?",
    a: "Start it again and it carries on. Every outside write is journaled first and checked against the remote after a restart, so nothing is sent twice.",
  },
  {
    q: "Which languages does it support?",
    a: "Java today: Java 8 to 17, with packs for Java 21, JUnit 5 and Spring Boot 3. Packs for Node and Python are planned but not built.",
  },
];

/** One line of today's SonarQube Cloud verdict on main, or nothing when it could not be read. */
function sonarLine(data: SiteData): string {
  const m = data.sonar;
  if (m === null) return "";
  return `<p class="sq-line label"><span class="lamp ${m.gate === "OK" ? "s-merged" : "s-refused"}" aria-hidden="true"></span><a class="link" href="${SONAR_URL}">SonarQube gate on main: ${m.gate === "OK" ? "passed" : "failed"}</a><span>${m.coverage.toFixed(1)}% coverage</span><span>${m.bugs} bugs</span><span>${m.vulnerabilities} vulnerabilities</span><span>read ${esc(m.readAt.slice(0, 10))}</span></p>`;
}

function faqSection(): string {
  const items = FAQ.map(
    (f) =>
      `<details class="faq-i"><summary><span>${esc(f.q)}</span><span class="faq-x" aria-hidden="true"></span></summary><div class="faq-a"><p>${esc(f.a)}</p></div></details>`,
  ).join("");
  return `<section class="section" id="faq" aria-labelledby="faq-h">
  <div class="wrap faq">
    <div>
      <h2 class="h1" id="faq-h" data-split>Questions people ask.</h2>
      <p class="lead">Before you hand it a repository.</p>
      <p><a class="btn" href="/run/">Run it on your repo <span class="arrow" aria-hidden="true">→</span></a></p>
    </div>
    <div class="faq-list">${items}</div>
  </div>
</section>
<script type="application/ld+json">${faqJsonLd()}</script>`;
}

/** Structured data for the FAQ and the tool itself, built from the same text the page shows. */
export function faqJsonLd(): string {
  const graph = [
    {
      "@type": "SoftwareSourceCode",
      name: "Sunset Shift",
      description:
        "An overnight crew of agents that moves code off end-of-life runtimes one module at a time, and merges only what every check accepts.",
      codeRepository: "https://github.com/Prashant-thakur77/sunset-shift",
      license: "https://www.apache.org/licenses/LICENSE-2.0",
      url: "https://sunset-shift.prashantthakur.dev/",
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(
    /</g,
    "\\u003c",
  );
}

/** One merged module of the newest published night, station by station; nothing until there is one. */
export function oneModule(data: SiteData): string {
  const m = data.migration;
  if (m === null) return "";
  const minutes = Math.max(1, Math.round(totalSeconds(m) / 60));
  const back = m.punches.filter((p) => p.tone === "refused").length;
  const name = m.repo.split("/").at(-1) ?? m.repo;
  const said =
    back === 0
      ? "Nothing on this card was typed by hand."
      : `It was turned back ${back === 1 ? "once" : `${back} times`} on the way, and the card keeps that too.`;
  return `<section class="tc-sec" id="one-module" aria-labelledby="one-h">
  <div class="wrap tc-grid">
    <div class="tc-words">
      <h2 class="h1" id="one-h" data-split>One module, ${minutes} minutes.</h2>
      <p class="lead">This is how ${esc(name)} got from Java 8 to Java 17: what each station found, and when. ${said}</p>
      <p class="tc-cost"><b class="num">$${m.usd.toFixed(2)}</b> <span>is what Tirion cost on it. The recipe and the checks run without a model.</span></p>
      <p><a class="btn" href="/watch/">See the whole night <span class="arrow" aria-hidden="true">→</span></a></p>
      <p class="label">Source: runs/${esc(m.epoch)}/events.jsonl</p>
    </div>
    ${timeCard(m)}
  </div>
</section>

`;
}

export function home(data: SiteData): string {
  const f = buildFacts(data);
  const leads = LEADS.map(
    (l) =>
      `<div data-lead-def="${l.code}"><dt class="plate-t"><span class="ld-lamp" aria-hidden="true"></span>${l.code} · ${l.name}</dt><dd>${l.says}</dd></div>`,
  ).join("");
  return `<main id="main">
<section class="hero" data-horizon>
  <div class="wrap hero-top">
    <p class="hero-kick label" data-intro><span>Java 8 → 17</span><span class="hk-more">Packs for Java 21, JUnit 5, Spring Boot 3</span><span class="t-live">Runs overnight, unattended</span></p>
    <h1 class="hero-t" data-split><span class="ln">Clock out at sunset.</span> <span class="ln">Wake up migrated.</span></h1>
    <div class="hero-row">
      <div class="hero-sub">
        <p class="lead" data-intro>An overnight crew of agents moves your code off end-of-life runtimes, one module at a time. It merges only what every check accepts. Everything else it refuses, and writes down why.</p>
        <div class="hero-cta" data-intro>
          <a class="btn primary" href="/watch/">Watch a night <span class="arrow" aria-hidden="true">→</span></a>
          <a class="btn" href="#home-lever">Try the merge lever <span class="arrow" aria-hidden="true">↓</span></a>
        </div>
      </div>
      ${heroProof(data)}
    </div>
  </div>
  <figure class="hero-scene">
    ${horizonMarkup()}
    <figcaption class="hz-cap wrap">
      <p class="hz-say label"><span class="hz-tag">Diagram</span> <span data-hz-say>Every module passes five checks before it reaches main.</span></p>
      ${readout(data)}
    </figcaption>
  </figure>
  <div class="wrap hero-built">
    <p class="hero-foot label"><a class="link" href="/stack/omega/">Crew built on Omega from Future AGI</a><a class="link" href="/stack/tirion/">Migrations written by Tirion from Sonar</a><a class="link" href="/stack/sonarqube/">Checked by SonarQube and Gitar review</a></p>
  </div>
</section>

${oneModule(data)}<section class="section" id="say-no" aria-labelledby="say-no-h">
  <div class="wrap">
    <div class="split il-split">
      <div class="il-intro">
        <h2 class="h1" id="say-no-h" data-split>It is built to say no.</h2>
        <p class="lead">In a signal box, a lever cannot move until the levers it depends on have moved first. The plate above it names them. Sunset Shift merges the same way. Try it.</p>
        <p><a class="btn" href="/gates/">Every gate, with a real refusal <span class="arrow" aria-hidden="true">→</span></a></p>
      </div>
      ${leverMarkup("home-lever")}
      <dl class="leads-dl">${leads}</dl>
    </div>
  </div>
</section>

<section class="section" id="plug" aria-labelledby="plug-h">
  <div class="wrap">
    <h2 class="h1" id="plug-h" data-split>Kill it mid‑write. Nothing goes out twice.</h2>
    <div class="sec-split">
      <div>
        <p class="lead">Every outside write is journaled first, and after a restart the crew asks the remote before it sends anything again. Kill the night at any point: it carries on where it stopped.</p>
        <pre class="code keep" data-copy><code>${esc(REHEARSAL.command)}</code></pre>
        <p class="label">Runs on the built-in fixtures: no key, no network.</p>
        <p class="quiet cmd-note">That is one kill, seed ${REHEARSAL.seed}. The ${data.soak.length} kills in the tally are one per seed, as from <code>${esc(REHEARSAL.soakCommand)}</code>, and the control run from <code>${esc(REHEARSAL.controlCommand)}</code>. Both need no key either.</p>
        <p><a class="btn primary" href="/watch/#plug">Watch one run of it <span class="arrow" aria-hidden="true">→</span></a></p>
      </div>
      ${soakTally(data.journal, data.soak, data.control)}
    </div>
  </div>
</section>

<section class="section" aria-labelledby="sun-h">
  <div class="wrap">
    <h2 class="h1" id="sun-h" data-split>Built the same way it works.</h2>
    <div class="sec-split">
    <div>
    <p class="lead">The crew was built pull request by pull request, and each one had to pass the same SonarQube gate and Gitar review it now runs against your code. These numbers are read from the build journal.</p>
    <div class="stamps">${stamp("MERGED", `${f.prs} code pull requests`)}${stamp("REFUSED", `SonarQube gate · ${f.gateFailed}`)}</div>
    <p class="ledger">${f.fixed} review and gate findings fixed before merge. Lowest coverage on new code at merge: ${f.minCov === null ? "not recorded" : `${f.minCov.toFixed(1)}%`}. Tirion's cost to build it, every run counted: $${f.usd.toFixed(2)}.</p>
    <p class="label">Source: docs/build-journal.md · read ${esc(data.generatedAt.slice(0, 10))}</p>
    <p><a class="btn" href="/proof/">The proof, figure by figure <span class="arrow" aria-hidden="true">→</span></a></p>
    </div>
    ${registerPlate(f)}
    </div>
  </div>
</section>
<section class="section" id="carries" aria-labelledby="carries-h">
  <div class="wrap">
    <div class="sec-split">
      <div>
        <h2 class="h1" id="carries-h" data-split>Five parts. Three can say no.</h2>
        <p class="lead">Omega from Future AGI runs the crew: one durable run per module, a ledger for every outside write, a spend ledger for every model call. Tirion, Sonar's coding agent, writes the patches; SonarQube and Gitar check every pull request, and a person approves the first merge. When the gate fails, its findings go back to Tirion for another try.</p>
        ${sonarLine(data)}
        <p><a class="btn primary" href="/stack/">What carries the night <span class="arrow" aria-hidden="true">→</span></a></p>
      </div>
      ${rack()}
    </div>
  </div>
</section>
<section class="section" id="film" data-night aria-labelledby="film-h">
  <div class="wrap film">
    <h2 class="h1" id="film-h" data-split>The night in three minutes.</h2>
    <video class="film-v" controls preload="none" playsinline width="1920" height="1080" poster="/film/poster.jpg"><source src="/film/sunset-shift.mp4" type="video/mp4"></video>
    <p class="label">Captions are part of the picture. Every figure about the crew comes from a file in the repository; outside figures name their source on screen.</p>
  </div>
</section>
<section class="section" id="tools" aria-labelledby="tools-h">
  <div class="wrap doc-g">
    <div class="doc-h"><h2 class="h2" id="tools-h" data-split>Take one away, and nothing merges.</h2></div>
    <div class="doc-b"><p class="lead">Each tool has a page of its own: how much we used it, how deeply, the best things it did, and what would break without it.</p>${siblings("tool", "/")}</div>
  </div>
</section>
<section class="section" id="case" aria-labelledby="case-h">
  <div class="wrap doc-g">
    <div class="doc-h"><h2 class="h2" id="case-h" data-split>Old code runs until the day it can't.</h2></div>
    <div class="doc-b"><p class="lead">Upgrades wait because nobody has a free week for them. See what a night would do with a repository of yours. The scan needs no key and changes nothing.</p>
    <pre class="code" data-copy tabindex="0"><code>npx sunset-shift scan owner/name</code></pre>${siblings("read", "/")}</div>
  </div>
</section>
${faqSection()}
</main>`;
}
