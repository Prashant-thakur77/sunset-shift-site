/**
 * The lever plate: an enamel plate, half a sun on the horizon, a lever hand pivoting from the
 * horizon's centre. Normal leans left over a red tab; thrown leans right over a green tab.
 * The hand and the tab are separate groups so the preloader and the footer can throw them.
 */
export function mark(state: "normal" | "thrown" = "thrown", title = "Sunset Shift"): string {
  const angle = state === "thrown" ? 23 : -23;
  const tab = state === "thrown" ? "var(--plate-green)" : "var(--plate-red)";
  const a11y = title ? `role="img" aria-label="${title}"` : `aria-hidden="true" focusable="false"`;
  return `<svg class="mark" viewBox="0 0 100 100" ${a11y}>
  <rect x="6" y="6" width="88" height="88" rx="10" fill="var(--plate)"/>
  <rect x="11" y="11" width="78" height="78" rx="6" fill="none" stroke="var(--inlay)" stroke-width="2.5"/>
  <path d="M26 66a24 24 0 0 1 48 0z" fill="var(--sun)"/>
  <line x1="17" y1="66" x2="83" y2="66" stroke="var(--inlay)" stroke-width="4"/>
  <g class="mark-hand" style="transform-origin:50px 66px;transform:rotate(${angle}deg)">
    <line x1="50" y1="66" x2="50" y2="23" stroke="var(--inlay)" stroke-width="6" stroke-linecap="round"/>
    <rect x="43" y="16" width="14" height="9" rx="2" fill="var(--inlay)"/>
  </g>
  <circle cx="50" cy="66" r="6" fill="var(--inlay)"/>
  <rect class="mark-tab" x="40" y="75" width="20" height="5" rx="1.5" fill="${tab}"/>
</svg>`;
}
