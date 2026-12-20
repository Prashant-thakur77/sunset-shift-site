/**
 * Where the kill test cuts the crew: the seven points in `packages/crew/src/night.kill.test.ts`,
 * set out along one outside write's life. Each mark is one SIGKILL followed by a restart.
 */
export const KILL_STOPS = [
  { key: "start", name: "Module starts", says: "Nothing sent yet" },
  { key: "before", name: "Journal written", says: "Entry saved, write not sent" },
  { key: "accepted", name: "Remote accepts", says: "Sent, receipt not saved" },
  { key: "recorded", name: "Receipt saved", says: "Write finished" },
] as const;

export const KILL_ROWS = [
  { name: "A module that merges", at: ["start", "before", "accepted", "recorded"] },
  { name: "A module refused", at: ["before", "accepted", "recorded"] },
] as const;

export function killPoints(): string {
  const head =
    KILL_STOPS.map(
      (s) =>
        `<th scope="col"><span class="kp-n">${s.name}</span><span class="kp-s">${s.says}</span></th>`,
    ).join("") +
    `<th scope="col" class="kp-end"><span class="kp-n">After restart</span><span class="kp-s">What the test checks</span></th>`;
  const rows = KILL_ROWS.map((r) => {
    const cells = KILL_STOPS.map((s) => {
      const hit = (r.at as readonly string[]).includes(s.key);
      return hit
        ? `<td class="kp-hit"><span class="kp-x" role="img" aria-label="Killed here">✕</span></td>`
        : `<td class="kp-miss"><span class="sr-only">Not killed here</span></td>`;
    }).join("");
    const end = `<td class="kp-ok"><span class="kp-tick" aria-hidden="true">✓</span><span class="kp-r">Ends once, 0 repeats</span></td>`;
    return `<tr><th scope="row">${r.name}</th>${cells}${end}</tr>`;
  }).join("");
  const total = KILL_ROWS.reduce((n, r) => n + r.at.length, 0);
  return `<figure class="kp" data-reveal>
  <table><thead><tr><td></td>${head}</tr></thead><tbody>${rows}</tbody></table>
  <figcaption class="label">${total} SIGKILLs, one at each ✕, each followed by a restart of the same night. Every module still ends exactly once, every write reaches the remote once, and a third start changes nothing. From packages/crew/src/night.kill.test.ts.</figcaption>
</figure>`;
}
