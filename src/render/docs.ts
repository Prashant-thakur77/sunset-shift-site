import { esc } from "../art/svg.ts";
import type { SiteData } from "../data/model.ts";
import { type Block, block, type Chapter, type Doc, inline, parseDoc, resolver } from "./md.ts";
import { pageHead, sectionHead } from "./pages.ts";
import { REPO_URL } from "./site.ts";

export type Group = "tool" | "score" | "read";

export interface DocPage {
  /** Name of the renderer and of the page's entry. */
  key: string;
  file: string;
  path: string;
  group: Group;
  label: string;
  /** The page's headline; the document's own title is the browser title. */
  title: string;
  short: string;
  /** One line for the link to this page. */
  line: string;
}

/** The repository's documents that are also pages here. */
export const DOC_PAGES: readonly DocPage[] = [
  {
    key: "tirion",
    file: "docs/sponsors/tirion.md",
    path: "/stack/tirion/",
    group: "tool",
    label: "Tirion · Sonar's coding agent",
    title: "Tirion writes.",
    short: "Tirion",
    line: "Writes every change that needs judgement",
  },
  {
    key: "sonarqube",
    file: "docs/sponsors/sonarqube.md",
    path: "/stack/sonarqube/",
    group: "tool",
    label: "SonarQube · Sonar's quality gate",
    title: "SonarQube decides.",
    short: "SonarQube",
    line: "Its gate decides what may merge",
  },
  {
    key: "omega",
    file: "docs/sponsors/omega.md",
    path: "/stack/omega/",
    group: "tool",
    label: "Omega · Future AGI's agent runtime",
    title: "Omega keeps going.",
    short: "Omega",
    line: "Keeps the whole night alive through a crash",
  },
  {
    key: "gitar",
    file: "docs/sponsors/gitar.md",
    path: "/stack/gitar/",
    group: "tool",
    label: "Gitar · the reviewer",
    title: "Gitar reads.",
    short: "Gitar",
    line: "Sees what the tests cannot",
  },
  {
    key: "why",
    file: "docs/why-it-matters.md",
    path: "/why/",
    group: "read",
    label: "The problem",
    title: "Old code runs until it can't.",
    short: "Why it matters",
    line: "The pain, who has it, how big it is and where this goes",
  },
  {
    key: "different",
    file: "docs/how-it-differs.md",
    path: "/different/",
    group: "read",
    label: "The comparison",
    title: "A green build is the start.",
    short: "How it differs",
    line: "By hand, by recipe, by one agent, and by this crew",
  },
  {
    key: "tests",
    file: "docs/tests.md",
    path: "/tests/",
    group: "read",
    label: "Tests and proofs",
    title: "Everything we tried to break.",
    short: "What we tested",
    line: "The suite, the kills, the cheats and the calls after a merge",
  },
  {
    key: "sixDays",
    file: "docs/six-days.md",
    path: "/six-days/",
    group: "read",
    label: "The week",
    title: "Six days, one crew.",
    short: "Six days of work",
    line: "What was built each day, and what we threw away",
  },
  {
    key: "scoring",
    file: "docs/scoring/README.md",
    path: "/scoring/",
    group: "score",
    label: "For the judges",
    title: "One page for each criterion.",
    short: "All criteria",
    line: "The five criteria and the bonus on one page",
  },
  {
    key: "score1",
    file: "docs/scoring/1-tirion-and-sonarqube.md",
    path: "/scoring/tirion-and-sonarqube/",
    group: "score",
    label: "Criterion 1 · 25 points",
    title: "Tirion and SonarQube.",
    short: "Tirion and SonarQube",
    line: "How deeply the two are used",
  },
  {
    key: "score2",
    file: "docs/scoring/2-omega.md",
    path: "/scoring/omega/",
    group: "score",
    label: "Criterion 2 · 25 points",
    title: "Omega.",
    short: "Omega",
    line: "How deeply Omega is used",
  },
  {
    key: "score3",
    file: "docs/scoring/3-tools-together.md",
    path: "/scoring/together/",
    group: "score",
    label: "Criterion 3 · 20 points",
    title: "The two together.",
    short: "The tools together",
    line: "One module from start to finish",
  },
  {
    key: "score4",
    file: "docs/scoring/4-leave-it-running.md",
    path: "/scoring/leave-it-running/",
    group: "score",
    label: "Criterion 4 · 20 points",
    title: "Would a team leave it running?",
    short: "Leave it running",
    line: "What keeps an unattended night safe",
  },
  {
    key: "score5",
    file: "docs/scoring/5-video.md",
    path: "/scoring/video/",
    group: "score",
    label: "Criterion 5 · 10 points",
    title: "The demo film.",
    short: "Demo video",
    line: "What each part shows and what proves it",
  },
  {
    key: "score6",
    file: "docs/scoring/6-creativity-and-morning-report.md",
    path: "/scoring/morning-report/",
    group: "score",
    label: "The bonus",
    title: "The morning report.",
    short: "Morning report",
    line: "What is original, and the page you wake up to",
  },
];

const BY_FILE: ReadonlyMap<string, string> = new Map(DOC_PAGES.map((p) => [p.file, p.path]));

/** The first figure of a cell, set large, and the words that follow it. */
export function figure(cell: string): { big: string; rest: string } | null {
  const plain = cell.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "");
  const m = /^(\$?\d[\d,.]*\d%?|\$?\d%?)\s*(.*)$/.exec(plain);
  return m === null ? null : { big: m[1] ?? "", rest: (m[2] ?? "").replace(/^, */, "") };
}

/** Three figures of the document's first table, so the head shows only what the file says. */
function plates(doc: Doc): string {
  const table = doc.chapters
    .flatMap((c) => c.blocks)
    .find((b): b is Extract<Block, { kind: "table" }> => b.kind === "table");
  const rows = (table?.rows ?? [])
    .map((r) => ({ what: r[0] ?? "", fig: figure(r[1] ?? "") }))
    .filter((r) => r.fig !== null)
    .filter((r) => (r.fig?.rest.length ?? 99) < 60 && !/^,? *\d/.test(r.fig?.rest ?? ""))
    .slice(0, 3);
  if (rows.length < 3) return "";
  return `<dl class="doc-pl">${rows
    .map(
      (r) =>
        `<div><dt>${esc(r.what.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*]/g, ""))}${r.fig?.rest === "" ? "" : ` <span class="quiet">${esc(r.fig?.rest ?? "")}</span>`}</dt><dd class="num">${esc(r.fig?.big ?? "")}</dd></div>`,
    )
    .join("")}</dl>`;
}

function chapter(c: Chapter, page: DocPage, link: (h: string) => string): string {
  const first = c.blocks.findIndex((b) => b.kind === "h3");
  const before = first === -1 ? c.blocks : c.blocks.slice(0, first);
  const cases: Block[][] = [];
  for (const b of first === -1 ? [] : c.blocks.slice(first)) {
    if (b.kind === "h3") cases.push([b]);
    else cases.at(-1)?.push(b);
  }
  // Short stories stand side by side; a story that holds a table needs the full width.
  const wide = cases.some((k) => k.some((b) => b.kind === "table"));
  const draw = (b: Block) => block(b, link);
  return `<div class="wrap doc-g" id="${c.id}">
  <div class="doc-h">${sectionHead(page.short)}<h2 class="h2" data-split>${inline(c.title, link)}</h2></div>
  <div class="doc-b prose">${before.map(draw).join("\n")}</div>
  ${cases.length === 0 ? "" : `<div class="doc-c${wide ? " wide" : ""}">${cases.map((k) => `<article class="prose" data-reveal>${k.map(draw).join("\n")}</article>`).join("")}</div>`}
</div>`;
}

/** How much a chapter holds, in characters of its text. */
function weight(blocks: readonly Block[]): number {
  let n = 0;
  for (const b of blocks) {
    if (b.kind === "table") n += b.rows.flat().join(" ").length;
    else if (b.kind === "list") n += b.items.join(" ").length;
    else n += b.text.length;
  }
  return n;
}

/** A ground changes only when the one before has carried enough to read, so short chapters share one. */
export function grounds(chapters: readonly Chapter[], enough = 1500): Chapter[][] {
  const out: Chapter[][] = [];
  let held = enough;
  for (const c of chapters) {
    if (held >= enough) {
      out.push([]);
      held = 0;
    }
    out.at(-1)?.push(c);
    held += weight(c.blocks);
  }
  if (out.length === 0) return [[]];
  const last = out.at(-1);
  if (out.length > 1 && last !== undefined && held < enough / 2) {
    out.pop();
    out.at(-1)?.push(...last);
  }
  return out;
}

/** Links to the other pages of the same group. */
export function siblings(group: Group, current: string): string {
  return `<ul class="doc-sib">${DOC_PAGES.filter((p) => p.group === group)
    .map(
      (p) =>
        `<li><a href="${p.path}"${p.path === current ? ' aria-current="page"' : ""}><span class="plate-t">${p.short}</span><span class="doc-l">${p.line}</span></a></li>`,
    )
    .join("")}</ul>`;
}

const GROUP_TITLE: Record<Group, string> = {
  tool: "The four tools",
  score: "The criteria",
  read: "Read more",
};

export function docPage(page: DocPage, data: SiteData): string {
  const source = data.docs[page.file];
  if (source === undefined) throw new Error(`${page.file} is missing from the site data`);
  const doc = parseDoc(source);
  const link = resolver(page.file, BY_FILE, REPO_URL);
  const [lead, ...more] = doc.intro;
  const leadText = lead !== undefined && lead.kind === "p" ? inline(lead.text, link) : "";
  const rest = lead?.kind === "p" ? more : doc.intro;
  const jump =
    doc.chapters.length < 3
      ? ""
      : `<nav class="doc-nav" aria-label="On this page"><div class="wrap"><ol>${doc.chapters
          .map((c) => `<li><a class="link" href="#${c.id}">${inline(c.title, link)}</a></li>`)
          .join("")}</ol></div></nav>`;
  const intro =
    rest.length === 0
      ? ""
      : `<div class="wrap doc-g"><div class="doc-b prose">${rest.map((b) => block(b, link)).join("\n")}</div></div>`;
  return `<main id="main" class="doc">
${pageHead(page.label, page.title, leadText, page.group === "tool" ? plates(doc) : "")}
${jump}
${grounds(doc.chapters)
  .map(
    (group, i) =>
      `<section class="section doc-s">${i === 0 ? intro : ""}${group.map((c) => chapter(c, page, link)).join("\n")}</section>`,
  )
  .join("\n")}
<section class="section doc-more"><div class="wrap">
  ${sectionHead(GROUP_TITLE[page.group])}
  ${siblings(page.group, page.path)}
  <p class="label">This page is <a class="link" href="${REPO_URL}/blob/main/${page.file}">${page.file}</a> in the repository, read ${esc(data.generatedAt.slice(0, 10))}</p>
</div></section>
</main>`;
}
