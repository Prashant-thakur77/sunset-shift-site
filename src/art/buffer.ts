/** A siding that ends at a buffer stop with its red lamp lit: the 404 page's picture. */
export function bufferStop(): string {
  const sleepers = Array.from({ length: 11 }, (_, i) => {
    const x = 20 + i * 34;
    return `<rect x="${x}" y="196" width="12" height="44" rx="1.5" fill="var(--surface)" stroke="var(--line-strong)"/>`;
  }).join("");
  return `<svg class="buffer" viewBox="0 0 480 300" role="img" aria-label="A railway siding that ends at a buffer stop with its red lamp lit">
  ${sleepers}
  <line x1="0" x2="404" y1="206" y2="206" stroke="var(--text)" stroke-width="4"/>
  <line x1="0" x2="404" y1="230" y2="230" stroke="var(--text)" stroke-width="4"/>
  <g class="buffer-stop">
    <rect x="392" y="150" width="16" height="96" rx="2" fill="var(--inlay)" stroke="var(--line-strong)"/>
    <path d="M408 200 L 452 246 L 440 246 L 408 214 Z" fill="var(--inlay)" stroke="var(--line-strong)"/>
    <rect x="370" y="168" width="58" height="22" rx="3" fill="var(--plate-red)"/>
    <rect x="370" y="168" width="58" height="22" rx="3" fill="url(#bs-stripe)"/>
    <circle cx="378" cy="179" r="6" fill="var(--plate)"/>
    <circle cx="420" cy="179" r="6" fill="var(--plate)"/>
    <line x1="400" x2="400" y1="150" y2="104" stroke="var(--line-strong)" stroke-width="3"/>
    <circle class="buffer-lamp" cx="400" cy="92" r="13" fill="var(--refused)"/>
    <circle cx="400" cy="92" r="13" fill="none" stroke="var(--inset)" stroke-width="4"/>
  </g>
  <defs><pattern id="bs-stripe" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="12" fill="var(--plate)" opacity=".85"/></pattern></defs>
  <text x="0" y="284" class="buffer-t">END OF LINE · SECTION 404</text>
</svg>`;
}
