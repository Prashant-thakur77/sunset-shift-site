import { esc } from "../art/svg.ts";

type Lamp = "amber" | "merged" | "refused" | "text";
interface Line {
  who: string;
  lamp: Lamp;
  says: string;
  /** Mouth of the signal: happy, flat or unhappy. */
  mood: 1 | 0 | -1;
}
interface Panel {
  at: string;
  told: string;
  lines: readonly [Line, Line] | readonly [Line];
}

/** Times, file counts and figures are from the stored log and report of the night; the speech is ours. */
const PANELS: readonly Panel[] = [
  {
    at: "22:02",
    told: "The shift starts: 156 projects, each at a commit that still uses Java 8.",
    lines: [
      { who: "Omega", lamp: "amber", says: "156 projects. I'll write everything down.", mood: 1 },
    ],
  },
  {
    at: "04:11",
    told: "Tirion sends its first patch for para, a backend server.",
    lines: [
      { who: "Tirion", lamp: "amber", says: "35 files. Done!", mood: 1 },
      { who: "SonarQube", lamp: "refused", says: "28.5% tested. You need 80.", mood: -1 },
    ],
  },
  {
    at: "04:17",
    told: "Six minutes later there is a second patch.",
    lines: [
      { who: "Tirion", lamp: "amber", says: "35 files. Done again!", mood: 1 },
      { who: "SonarQube", lamp: "refused", says: "27.0%. That went down.", mood: -1 },
    ],
  },
  {
    at: "04:22",
    told: "The next answer is the same patch, unchanged.",
    lines: [
      { who: "Tirion", lamp: "amber", says: "And now?", mood: 0 },
      { who: "The crew", lamp: "text", says: "Same patch. I'm not even sending it.", mood: 0 },
    ],
  },
  {
    at: "04:26",
    told: "Third patch. It passes, gets its yes and is merged at 04:34.",
    lines: [
      { who: "Tirion", lamp: "amber", says: "Six files?", mood: 0 },
      { who: "SonarQube", lamp: "merged", says: "See? Passed.", mood: 1 },
    ],
  },
  {
    at: "05:10",
    told: "The shift ends and the report goes out.",
    lines: [
      {
        who: "The crew",
        lamp: "merged",
        says: "Good morning! 23 modules moved. 65 things went wrong.",
        mood: 1,
      },
      { who: "You", lamp: "text", says: "Coffee first.", mood: 0 },
    ],
  },
];

/** A railway signal with a face: the lamp shows what it says yes or no to. */
function signal(l: Line): string {
  const mouth = l.mood === 1 ? "M22 40q8 7 16 0" : l.mood === 0 ? "M23 42h14" : "M22 45q8 -7 16 0";
  return `<svg class="st-sig st-${l.lamp}" viewBox="0 0 60 120" aria-hidden="true"><path class="st-post" d="M30 62v58M18 119h24"/><rect class="st-head" x="8" y="8" width="44" height="54" rx="20"/><circle class="st-lamp" cx="30" cy="34" r="17"/><path class="st-face" d="M24 30v3M36 30v3"/><path class="st-face" d="${mouth}"/><path class="st-hood" d="M9 22a21 21 0 0 1 42 0"/></svg>`;
}

export function nightStrip(): string {
  return `<ol class="strip">${PANELS.map(
    (p, i) =>
      `<li class="st st-p${i + 1}"><p class="st-told"><b>${p.at}</b> ${esc(p.told)}</p><div class="st-scene">${p.lines
        .map(
          (l) =>
            `<div class="st-who"><p class="st-says"><span class="vh">${esc(l.who)}: </span>${esc(l.says)}</p>${signal(l)}<p class="st-name" aria-hidden="true">${esc(l.who)}</p></div>`,
        )
        .join("")}</div></li>`,
  ).join("")}</ol>`;
}
