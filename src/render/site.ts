import { type FlapRow, flapBoard } from "../art/flap.ts";
import { mark } from "../art/mark.ts";
import type { SiteData } from "../data/model.ts";

export const REPO_URL = "https://github.com/Prashant-thakur77/sunset-shift";

export const PAGES = [
  { path: "/night/", title: "How a night runs", short: "Night" },
  { path: "/gates/", title: "The gates", short: "Gates" },
  { path: "/stack/", title: "What carries it", short: "Stack" },
  { path: "/proof/", title: "Proof", short: "Proof" },
  { path: "/watch/", title: "Watch a night", short: "Watch" },
  { path: "/reports/", title: "Reports", short: "Reports" },
  { path: "/run/", title: "Run it", short: "Run it" },
] as const;

export const BUILT = { path: "/built/", title: "How it was built", short: "Built" } as const;

/** The page of the main menu that a deeper page belongs to. */
function inMenu(path: string): string {
  return [...PAGES, BUILT].find((p) => path.startsWith(p.path))?.path ?? path;
}

function navLinks(current: string): string {
  return [...PAGES, BUILT]
    .map(
      (p) =>
        `<a class="link nav-a" href="${p.path}"${p.path === current ? ' aria-current="page"' : ""}><span class="n-l">${p.title}</span><span class="n-s" aria-hidden="true">${p.short}</span>${p.path === current ? '<span class="n-here" aria-hidden="true"></span>' : ""}</a>`,
    )
    .join("");
}

export function header(current: string): string {
  const menuRows = [...PAGES, BUILT]
    .map(
      (p, i) =>
        `<li><a href="${p.path}"${p.path === current ? ' aria-current="page"' : ""}><span class="label">${String(i + 1).padStart(2, "0")}</span><span class="m-t">${p.title}</span></a></li>`,
    )
    .join("");
  return `<a class="skip" href="#main">Skip to content</a>
<header class="hdr" data-hdr>
  <div class="wrap hdr-in">
    <a class="brand" href="/" aria-label="Sunset Shift, home">${mark("thrown", "")}<span class="plate-t">Sunset Shift</span></a>
    <span class="clock label" data-clock aria-hidden="true"><span class="lamp s-idle"></span><span data-clock-t>--:--:--</span> UTC</span>
    <nav class="nav" aria-label="Main">${navLinks(inMenu(current))}<a class="link nav-a nav-gh" href="${REPO_URL}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg><span>Source</span></a></nav>
    <button class="menu-btn label" type="button" aria-expanded="false" aria-controls="menu" data-menu-btn>Menu</button>
  </div>
  <div class="menu" id="menu" hidden data-menu>
    <ul class="wrap">${menuRows}</ul>
    <div class="wrap menu-foot label"><span>Night shift · Java 8 → 17</span><a class="link" href="${REPO_URL}">Source on GitHub</a></div>
  </div>
</header>`;
}

const ROUTE: [string, string][] = [
  ["Home", "/"],
  ["How a night runs", "/night/"],
  ["The gates", "/gates/"],
  ["What carries it", "/stack/"],
  ["Proof", "/proof/"],
  ["Watch a night", "/watch/"],
  ["Reports and logs", "/reports/"],
  ["Run it", "/run/"],
  ["How it was built", "/built/"],
];

/** The longer pages, listed by group in the footer. */
const READ: [string, [string, string][]][] = [
  [
    "The four tools",
    [
      ["Tirion", "/stack/tirion/"],
      ["SonarQube", "/stack/sonarqube/"],
      ["Omega", "/stack/omega/"],
      ["Gitar", "/stack/gitar/"],
    ],
  ],
  [
    "The case",
    [
      ["Why it matters", "/why/"],
      ["How it differs", "/different/"],
      ["What we tested", "/tests/"],
      ["Six days of work", "/six-days/"],
    ],
  ],
  [
    "For judges",
    [
      ["All criteria", "/scoring/"],
      ["Kill it yourself", `${REPO_URL}/blob/main/JUDGES.md`],
      ["The scan on npm", "https://www.npmjs.com/package/sunset-shift"],
    ],
  ],
];

/** The next page in reading order, shown as the footer board's next departure. Dest fits 15 cells, via 18. */
const NEXT: Record<string, { dest: string; via: string; href: string; cta: string }> = {
  "/": { dest: "Night runs", via: "Seven stations", href: "/night/", cta: "How a night runs" },
  "/night/": { dest: "The gates", via: "Five checks", href: "/gates/", cta: "Meet the gates" },
  "/gates/": {
    dest: "The stack",
    via: "Omega, SonarQube",
    href: "/stack/",
    cta: "What carries the night",
  },
  "/stack/": { dest: "Proof", via: "Pull the plug", href: "/proof/", cta: "See the proof" },
  "/proof/": {
    dest: "Watch a night",
    via: "Kill test replay",
    href: "/watch/",
    cta: "Watch a run",
  },
  "/watch/": {
    dest: "The reports",
    via: "Every run",
    href: "/reports/",
    cta: "Read the reports",
  },
  "/reports/": { dest: "Run it", via: "No keys needed", href: "/run/", cta: "How to run it" },
  "/run/": {
    dest: "The build",
    via: "Every pull request",
    href: "/built/",
    cta: "How it was built",
  },
  "/built/": { dest: "Home", via: "Back to sunset", href: "/", cta: "Back to the start" },
};

export function footer(data: SiteData, path = "/"): string {
  const next = NEXT[path] ?? NEXT["/stack/"];
  const night = data.night;
  const live =
    night === null
      ? "No night logged yet"
      : `Last night ${night.epoch} · ${night.counts.merged} merged · ${night.counts.refused} refused · ${night.counts.parked} parked`;
  const last: FlapRow =
    night === null
      ? {
          time: "--:--",
          dest: "First night",
          via: "Not logged yet",
          status: "Waiting",
          tone: "parked",
        }
      : {
          time: night.clockOut.slice(11, 16),
          dest: `Night ${night.epoch.slice(5)}`,
          via: `${night.counts.merged} merged ${night.counts.refused} refused`,
          status: "Arrived",
          tone: night.counts.refused > 0 ? "refused" : "merged",
        };
  const rows: FlapRow[] = [
    { time: "22:00", dest: "Night shift", via: "Java 8 → 17", status: "Nightly", tone: "quiet" },
    {
      time: "05:00",
      dest: "Sunrise report",
      via: "Your inbox",
      status: "Nightly",
      tone: "quiet",
    },
    last,
    {
      time: "Next",
      dest: next?.dest ?? "",
      via: next?.via ?? "",
      status: "Boarding",
      tone: "merged",
    },
  ];
  return `<footer class="ftr" data-footer>
  <div class="wrap">
    <div class="ftr-board">
      <div class="fb-title"><span class="ftr-mark" data-ftr-mark>${mark("normal", "Sunset Shift")}</span><span class="plate-t">Sunset Shift</span><span class="label fb-sub">Departures · UTC</span></div>
      ${flapBoard(rows)}
      <div class="ftr-cta"><p class="lead">Your repository can board tonight. Set a cap, clock out, read the report at sunrise.</p><div class="ftr-go"><a class="btn primary" href="${next?.href ?? "/"}">Next: ${next?.cta ?? ""} <span class="arrow" aria-hidden="true">→</span></a>${path === "/run/" ? "" : `<a class="btn" href="/run/">Run it</a>`}</div></div>
    </div>
    <nav class="ftr-route" aria-label="Every page, in reading order">
      <p class="label f-h">The line, in reading order</p>
      <ol class="rt">${ROUTE.map(([t, h]) => `<li class="rt-stop${h === path ? " here" : ""}"><a href="${h}"${h === path ? ` aria-current="page"` : ""}><span class="rt-dot" aria-hidden="true"></span><span class="rt-name">${t}</span>${h === path ? `<span class="rt-here label">You are here</span>` : ""}</a></li>`).join("")}</ol>
    </nav>
    <nav class="ftr-read" aria-label="Read more">${READ.map(([t, links]) => `<div><p class="label f-h">${t}</p><ul>${links.map(([n, h]) => `<li><a class="link" href="${h}"${h === path ? ' aria-current="page"' : ""}>${n}</a></li>`).join("")}</ul></div>`).join("")}</nav>
    <ul class="ftr-ext">
      <li><a class="link" href="${REPO_URL}">Source on GitHub</a></li>
      <li><a class="link" href="${REPO_URL}/blob/main/docs/build-journal.md">Build journal</a></li>
      <li><a class="link" href="${REPO_URL}/blob/main/LICENSE">Licence: Apache-2.0</a></li>
      <li>Built for the Night Shift hackathon, 2026</li>
    </ul>
    <p class="ftr-live label"><span class="lamp s-running"></span> ${live}</p>
    <p class="ftr-legal label"><span>Sunset Shift · open source under Apache-2.0</span><span>Site data read from the repository on ${data.generatedAt.slice(0, 10)}</span></p>
  </div>
</footer>
<div class="blind" aria-hidden="true" data-blind><span class="blind-lamp"></span></div>`;
}
