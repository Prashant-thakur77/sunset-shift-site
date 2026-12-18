import { type FlapRow, flapBoard } from "../art/flap.ts";
import { mark } from "../art/mark.ts";
import type { SiteData } from "../data/model.ts";

export const REPO_URL = "https://github.com/Prashant-thakur77/sunset-shift";

export const PAGES = [
  { path: "/night/", title: "How a night runs", short: "Night" },
  { path: "/gates/", title: "The gates", short: "Gates" },
  { path: "/proof/", title: "Proof", short: "Proof" },
  { path: "/watch/", title: "Watch a night", short: "Watch" },
  { path: "/run/", title: "Run it", short: "Run it" },
] as const;

export const BUILT = { path: "/built/", title: "How it was built", short: "Built" } as const;

function navLinks(current: string): string {
  return [...PAGES, BUILT]
    .map(
      (p) =>
        `<a class="link nav-a" href="${p.path}"${p.path === current ? ' aria-current="page"' : ""}><span class="n-l">${p.title}</span><span class="n-s" aria-hidden="true">${p.short}</span></a>`,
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
    <nav class="nav" aria-label="Main">${navLinks(current)}</nav>
    <button class="menu-btn label" type="button" aria-expanded="false" aria-controls="menu" data-menu-btn>Menu</button>
  </div>
  <div class="menu" id="menu" hidden data-menu>
    <ul class="wrap">${menuRows}</ul>
    <div class="wrap menu-foot label"><span>Night shift · Java 8 → 17</span><a class="link" href="${REPO_URL}">Source on GitHub</a></div>
  </div>
</header>`;
}

export function footer(data: SiteData): string {
  const night = data.night;
  const live =
    night === null
      ? "No night logged yet"
      : `Last night ${night.epoch} · ${night.counts.merged} merged · ${night.counts.refused} refused · ${night.counts.parked} parked`;
  const col = (title: string, links: [string, string][]) =>
    `<div><h2 class="label f-h">${title}</h2><ul>${links.map(([t, h]) => `<li><a class="link" href="${h}">${t}</a></li>`).join("")}</ul></div>`;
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
    { time: "22:00", dest: "Night shift", via: "Java 8 → 17", status: "Scheduled", tone: "quiet" },
    {
      time: "05:00",
      dest: "Sunrise report",
      via: "Your inbox",
      status: "Scheduled",
      tone: "quiet",
    },
    last,
    {
      time: "--:--",
      dest: "Build of crew",
      via: `${data.journal.length} pull requests`,
      status: "Merged",
      tone: "merged",
    },
  ];
  return `<footer class="ftr" data-footer>
  <div class="wrap">
    <div class="ftr-board">
      <div class="fb-title"><span class="ftr-mark" data-ftr-mark>${mark("normal", "Sunset Shift")}</span><span class="plate-t">Sunset Shift</span><span class="label fb-sub">Departures · UTC</span></div>
      ${flapBoard(rows)}
      <div class="ftr-cta"><p class="lead">Your repository can board tonight. Set a cap, clock out, read the report at sunrise.</p><a class="btn primary" href="/run/">How to run it <span class="arrow" aria-hidden="true">→</span></a></div>
    </div>
    <div class="ftr-cols">
      ${col("The crew", [
        ["How a night runs", "/night/"],
        ["The gates", "/gates/"],
        ["Watch a night", "/watch/"],
      ])}
      ${col("Evidence", [
        ["Proof", "/proof/"],
        ["How it was built", "/built/"],
        ["Build journal", `${REPO_URL}/blob/main/docs/build-journal.md`],
      ])}
      ${col("Use it", [
        ["Run it", "/run/"],
        ["Source", REPO_URL],
        ["Licence: Apache-2.0", `${REPO_URL}/blob/main/LICENSE`],
      ])}
      ${col("Night Shift 2026", [["Built for the Night Shift hackathon", "/built/"]])}
    </div>
    <p class="ftr-live label"><span class="lamp s-running"></span> ${live}</p>
    <p class="ftr-legal label"><span>Sunset Shift · open source under Apache-2.0</span><span>Site data read from the repository on ${data.generatedAt.slice(0, 10)}</span></p>
  </div>
</footer>
<div class="blind" aria-hidden="true" data-blind><span class="blind-lamp"></span></div>`;
}
