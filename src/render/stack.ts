import { esc } from "../art/svg.ts";
import type { JournalEntry, OmegaGroup, SiteData, SonarMeasures } from "../data/model.ts";
import { siblings } from "./docs.ts";
import { buildFacts } from "./facts.ts";
import { pageHead, sectionHead } from "./pages.ts";
import { REPO_URL } from "./site.ts";

export const SONAR_URL = "https://sonarcloud.io/project/overview?id=Prashant-thakur77_sunset-shift";

/** Backticked names in a map description become code. */
function codeText(s: string): string {
  return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
}

/** Gitar's findings across the build journal, by the kind the journal gives them. */
export function gitarTally(journal: readonly JournalEntry[]) {
  const rows = journal.flatMap((e) => e.findings).filter((f) => /^Gitar\b/.test(f.source));
  const findings = rows.filter((f) => !/^Approved/.test(f.finding));
  const kinds = new Map<string, number>();
  for (const f of findings) {
    const raw = (f.source.split(",")[1]?.trim() ?? "").toLowerCase().replace(/s$/, "");
    const kind = ["bug", "security", "edge case", "quality", "rule", "test"].includes(raw)
      ? raw
      : "other";
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  const fixed = findings.filter((f) => /^(Fixed|Replaced|Removed)/.test(f.result)).length;
  const reviewed = journal.filter((e) => e.findings.some((f) => /^Gitar\b/.test(f.source))).length;
  return {
    findings: findings.length,
    fixed,
    reviewed,
    kinds: [...kinds.entries()].toSorted((a, b) => b[1] - a[1]),
  };
}

export function rack(): string {
  const row = (tone: string, name: string, job: string, veto: boolean) =>
    `<li class="rk"><span class="lamp ${tone}" aria-hidden="true"></span><span class="rk-n plate-t">${name}</span><span class="rk-j">${job}</span>${veto ? `<span class="rk-v label">Can say no</span>` : ""}</li>`;
  return `<ol class="rack" aria-label="What each part does">
${row("s-running", "Omega", "From Future AGI: runs the crew, its journal, memory and spend", false)}
${row("s-idle", "Tirion", "Sonar's coding agent: writes what the recipes cannot", false)}
${row("s-merged", "SonarQube", "Sonar's quality gate on every pull request", true)}
${row("s-merged", "Gitar", "Reviews every pull request", true)}
${row("s-parked", "A person", "Says yes to the first merge", true)}
</ol>`;
}

function omegaGroups(groups: readonly OmegaGroup[]): string {
  return groups
    .map(
      (g) => `<div class="om-g" data-reveal>
  <h3 class="h3 om-h">${esc(g.title)}</h3>
  <ul class="om-rows">${g.rows
    .map(
      (r) =>
        `<li class="om-r"><p class="om-p">${r.parts.map((p) => `<code>${esc(p)}</code>`).join(" ")}</p><p class="om-w">${codeText(r.what)}</p><p class="om-at label">${r.where.map((w) => `<a class="link" href="${esc(w.href)}">${esc(w.label)}</a>`).join(" · ")}</p></li>`,
    )
    .join("")}</ul>
</div>`,
    )
    .join("");
}

function sonarPanel(m: SonarMeasures | null): string {
  if (m === null)
    return `<div class="sq-panel" data-reveal><p class="quiet">SonarQube Cloud could not be reached when this page was built. The live numbers are on <a class="link" href="${SONAR_URL}">the project page</a>.</p></div>`;
  const cell = (label: string, value: string, good: boolean) =>
    `<div class="sq-c${good ? " ok" : ""}"><dt class="label">${label}</dt><dd class="num">${value}</dd></div>`;
  return `<div class="sq-panel" data-reveal>
  <p class="sq-gate ${m.gate === "OK" ? "ok" : "bad"}"><span class="lamp" aria-hidden="true"></span><span class="plate-t">Quality gate ${m.gate === "OK" ? "passed" : "failed"}</span></p>
  <dl class="sq-grid">
    ${cell("Coverage", `${m.coverage.toFixed(1)}%`, m.coverage >= 80)}
    ${cell("Bugs", String(m.bugs), m.bugs === 0)}
    ${cell("Vulnerabilities", String(m.vulnerabilities), m.vulnerabilities === 0)}
    ${cell("Security hotspots", String(m.hotspots), m.hotspots === 0)}
    ${cell("Code smells", String(m.codeSmells), m.codeSmells === 0)}
    ${cell("Duplicated lines", `${m.duplication.toFixed(1)}%`, m.duplication < 3)}
  </dl>
  <p class="label">${m.lines.toLocaleString("en-US")} lines of code on main · read from SonarQube Cloud ${esc(m.readAt.slice(0, 10))} · <a class="link" href="${SONAR_URL}">Open the project</a></p>
</div>`;
}

/** The loop where Omega's agents, Tirion and SonarQube hand work to each other, with the code behind each step. */
export const LOOP = [
  {
    who: "Scout",
    tool: "SonarQube",
    does: "Reads the repository's quality gate and its open issues before the night plans anything.",
    at: "packages/crew/src/agents/scout.ts#L213-L281",
  },
  {
    who: "Characterizer",
    tool: "SonarQube",
    does: "Records the open issues in the module's manifest, which the Migrator and the Challenger compare against.",
    at: "packages/crew/src/wiring.ts#L279-L306",
  },
  {
    who: "Migrator",
    tool: "Tirion",
    does: "Hands the module's leftover changes to Tirion, headless, under Omega's supervisor.",
    at: "packages/tools/src/tirion/worker.ts#L625-L640",
  },
  {
    who: "Gatekeeper",
    tool: "SonarQube",
    does: "Reads the gate on the exact commit of the pull request. A failed gate refuses the merge.",
    at: "packages/crew/src/agents/gatekeeper.ts#L455",
  },
  {
    who: "Triage",
    tool: "Tirion",
    does: "Sends the gate's findings, with file and line, back to Tirion for another attempt.",
    at: "packages/crew/src/agents/triage.ts#L176-L185",
  },
] as const;

function loopList(maxAttempts: number | null): string {
  return `<ol class="loop">${LOOP.map(
    (l, i) =>
      `<li class="lp-step" data-reveal><span class="lp-no num">${i + 1}</span><span class="lp-who plate-t">${l.who}</span><span class="lp-tool label">${l.tool}</span><p class="lp-does">${l.does}</p><a class="link lp-at label" href="${REPO_URL}/blob/main/${l.at}">${esc(l.at.replace(/#L(\d+)(-L(\d+))?$/, ":$1"))}</a></li>`,
  ).join("")}</ol>
  <p class="lp-back label"><span aria-hidden="true">↺</span> Steps 3 to 5 repeat until the gate passes${maxAttempts === null ? "" : `, at most ${maxAttempts} attempts a module`}. Nothing merges before it does.</p>`;
}

export function stack(data: SiteData): string {
  const f = buildFacts(data);
  const g = gitarTally(data.journal);
  const omegaParts = new Set(data.omega.flatMap((x) => x.rows.flatMap((r) => r.parts))).size;
  const read = esc(data.generatedAt.slice(0, 10));
  return `<main id="main">
${pageHead(
  "What carries the night",
  "Five parts. Three of them can say no.",
  "Omega from Future AGI runs the crew. Tirion, Sonar's coding agent, writes the patches, and SonarQube and Gitar check every pull request before a person approves the first merge. Here is what each one does on a night, with a link to the code that calls it.",
  rack(),
)}
<section class="section" id="pages"><div class="wrap doc-g">
  <div class="doc-h">${sectionHead("One page for each tool")}<h2 class="h2" data-split>How much, how deep, and what would break.</h2></div>
  <div class="doc-b">${siblings("tool", "/stack/")}</div>
</div></section>
<section class="section" id="together"><div class="wrap">
  ${sectionHead("How they work together")}
  <h2 class="h2" data-split>Tirion writes. SonarQube judges. Omega keeps it going.</h2>
  <p class="lead">Omega's agents hand every patch the recipes cannot make to Tirion, and nothing merges until SonarQube passes it. When the gate fails, its findings go back to Tirion.</p>
  ${loopList(data.nightly?.maxAttempts ?? null)}
  <p class="quiet lp-note">Known mechanical changes, such as the Java 17 recipes, are made without a model. They go through the same gate.</p>
</div></section>
<section class="section" id="omega"><div class="wrap">
  ${sectionHead("Omega · from Future AGI")}
  <h2 class="h2" data-split>Omega keeps the night alive.</h2>
  <p class="lead">Omega is the agent framework under the crew. The crew calls ${omegaParts} of its parts, and they are the reason a crash costs a pause instead of a night: each module is one durable run, every outside write goes through a ledger, and a restart picks up at the step it reached.</p>
  <div class="om">${omegaGroups(data.omega)}</div>
  <p class="label">Source: docs/omega-map.md · read ${read} · <a class="link" href="${REPO_URL}/blob/main/docs/omega-map.md">Open the map</a></p>
</div></section>
<section class="section" id="sonarqube"><div class="wrap">
  ${sectionHead("SonarQube · Sonar's quality gate")}
  <h2 class="h2" data-split>SonarQube decides what merges.</h2>
  <div class="sec-split">
  <div class="prose">
    <p>Every pull request the crew opens is scanned by SonarQube Cloud on the exact commit it wants to merge. If the quality gate fails, the module does not merge, and the reason goes into the morning report. The gate lives in SonarQube; the crew can read its verdict and has no way to change it.</p>
    <p>Sonar stands on both sides of each patch: Tirion writes it and SonarQube judges it, and neither can overrule the other. The crew was built under the same gate. ${f.prs} code pull requests went through it, and it refused ${f.gateFailed} of them before they were fixed. The panel shows the main branch today.</p>
    <p><a class="btn" href="/gates/">All six gates <span class="arrow" aria-hidden="true">→</span></a></p>
  </div>
  ${sonarPanel(data.sonar)}
  </div>
</div></section>
<section class="section" id="gitar"><div class="wrap">
  ${sectionHead("Gitar · the review")}
  <h2 class="h2" data-split>Gitar reads every pull request.</h2>
  <div class="sec-split">
  <div class="prose">
    <p>Gitar reviews each pull request the crew opens, and a blocking finding stops the merge. Building the crew, it reviewed ${g.reviewed} pull requests. The build journal lists its findings in ${g.findings} rows, some grouping several findings, and ${g.fixed} of those rows are marked fixed before merge. Its suggestions are never applied on their own: a fix is a new commit that goes through the gate again.</p>
    <p class="label">Source: docs/build-journal.md · read ${read}</p>
  </div>
  <dl class="gt-tally" data-reveal aria-label="Rows of Gitar findings in the build journal, by kind">${g.kinds
    .map(
      ([k, n]) =>
        `<div><dt>${esc(k)}</dt><dd><span class="gt-bar" style="--n:${(n / Math.max(1, g.kinds[0]?.[1] ?? 1)).toFixed(3)}"></span><span class="num">${n}</span></dd></div>`,
    )
    .join("")}</dl>
  </div>
</div></section>
<section class="section" id="tirion"><div class="wrap">
  ${sectionHead("Tirion · Sonar's coding agent")}
  <h2 class="h2" data-split>Tirion writes what the recipes cannot.</h2>
  <div class="prose">
    <p>Known changes are made by recipes first, with no model. What is left goes to Tirion, one module at a time, headless under Omega's supervisor, inside the module's worktree and under the module's cost cap. A second agent challenges the patch before the gates see it. Tirion also wrote this crew: ${f.runs} runs for $${f.usd.toFixed(2)}, every run counted.</p>
    <p><a class="btn" href="/built/">Every Tirion run <span class="arrow" aria-hidden="true">→</span></a></p>
  </div>
</div></section>
<section class="section" id="notes"><div class="wrap">
  ${sectionHead("Notes for the teams behind the tools")}
  <h2 class="h2" data-split>What whole nights taught us.</h2>
  <p class="lead">These tools ran for whole nights with nobody watching. We wrote down what held, what surprised us and how to see it for yourself.</p>
  <ul class="beyond">
    <li data-reveal><h3 class="h3">For Omega</h3><p>The run store and the journal came back after every kill in our test. The memory gate takes about 1 random id in 580 for a credit card and blanks it, so we keep ids out of a memory's text.</p></li>
    <li data-reveal><h3 class="h3">For Sonar</h3><p>The gate was never changed to let a night pass. A new project reads 0% coverage until its scan knows where the report is; a message saying so would point straight at the cause.</p></li>
    <li data-reveal><h3 class="h3">For Gitar</h3><p>Its GitHub check is green once the review is done, also when the verdict asks for changes. The crew reads the verdict itself.</p></li>
  </ul>
  <p><a class="link" href="${REPO_URL}/blob/main/docs/tool-notes.md">Read all the notes</a></p>
</div></section>
<section class="section" id="beyond"><div class="wrap">
  ${sectionHead("Beyond this repository")}
  <h2 class="h2" data-split>Let agents work at night. Let your checks decide.</h2>
  <ul class="beyond">
    <li data-reveal><h3 class="h3">If you run SonarQube</h3><p>Your quality gate becomes the merge rule for agent code, with no new policy to write. An agent's pull request is held to the same bar as a person's.</p></li>
    <li data-reveal><h3 class="h3">If you build agents on Omega</h3><p>Durable runs, the side-effect ledger and the spend ledger are what make an unattended night safe to stop and restart. <a class="link" href="${REPO_URL}/blob/main/docs/omega-map.md">The map</a> shows each one in use.</p></li>
    <li data-reveal><h3 class="h3">If you maintain old Java</h3><p>Point the crew at a repository, set a cap, and read the report in the morning: what merged, what was refused and why. Nothing merges that your checks did not accept.</p></li>
  </ul>
  <p><a class="btn primary" href="/run/">Run it on your repository <span class="arrow" aria-hidden="true">→</span></a></p>
</div></section>
</main>`;
}
