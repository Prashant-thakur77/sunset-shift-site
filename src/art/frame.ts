/**
 * The lever frame: six levers in a row, as in a signal box, one per gate. Each lever is a link to
 * its gate further down the page; hovering or focusing it pulls the lever over. A lever whose gate
 * has refused a patch in the build journal carries a red collar.
 */
export interface FrameLever {
  code: string;
  name: string;
  refused: boolean;
}

const W = 440;
const H = 300;
const PIVOT_Y = 236;

function lever(l: FrameLever, i: number, n: number): string {
  const x = 50 + (i * (W - 100)) / (n - 1);
  const person = l.code === "AP";
  const handle = person ? "var(--plate-green)" : "var(--plate-red)";
  const collar = l.refused
    ? `<rect x="${x - 7}" y="150" width="14" height="9" rx="2" fill="var(--plate-red)" class="lf-collar"/>`
    : "";
  return `<a class="lf-lever" href="#${l.code.toLowerCase()}" aria-label="${l.code}, ${l.name}: go to this gate">
    <g class="lf-arm" style="transform-origin:${x}px ${PIVOT_Y}px">
      <rect x="${x - 4}" y="58" width="8" height="${PIVOT_Y - 58}" rx="3" fill="var(--plate)"/>
      <rect x="${x - 9}" y="40" width="18" height="34" rx="6" fill="${handle}"/>
      <rect x="${x - 6}" y="96" width="12" height="6" rx="2" fill="var(--plate)" opacity="0.6"/>
      ${collar}
    </g>
    <rect x="${x - 21}" y="${PIVOT_Y + 18}" width="42" height="24" rx="3" class="lf-plate"/>
    <text x="${x}" y="${PIVOT_Y + 35}" text-anchor="middle" class="lf-code">${l.code}</text>
  </a>`;
}

export function leverFrame(levers: readonly FrameLever[]): string {
  const n = levers.length;
  const quadrant = `<path d="M24 ${PIVOT_Y - 4} H${W - 24}" stroke="var(--line-strong)" stroke-width="10" stroke-linecap="round"/>`;
  const floor = `<rect x="14" y="${PIVOT_Y + 2}" width="${W - 28}" height="12" rx="3" fill="var(--inlay)"/>`;
  return `<figure class="lever-frame">
  <svg viewBox="0 0 ${W} ${H}" role="group" aria-label="The lever frame: one lever for each gate">
    ${quadrant}${floor}
    ${levers.map((l, i) => lever(l, i, n)).join("")}
  </svg>
  <figcaption class="label">Six levers, one per gate. Pick one to read what it checks${levers.some((l) => l.refused) ? "; a red collar means it has refused a patch while the crew was being built" : ""}.</figcaption>
</figure>`;
}
