import { esc } from "./svg.ts";

const toMin = (v: string): number => {
  const [h = 0, m = 0] = v.split(":").map(Number);
  return h * 60 + m;
};

/**
 * The night window as a timetable strip: an hour scale from three hours before clock-out to three
 * after sunrise, with the window shaded. Plain HTML, so every label stays readable on a phone.
 */
export function nightStrip(start: string, end: string, tz: string): string {
  const s = Math.floor(toMin(start) / 60);
  const e = Math.ceil(toMin(end) / 60);
  const span = (((e - s) % 24) + 24) % 24 || 24;
  const before = 3;
  const after = 3;
  const hours = Array.from(
    { length: before + span + after + 1 },
    (_, i) => (s - before + i + 24) % 24,
  );
  const cols = hours.length - 1;
  const from = before + 1;
  const to = before + span + 1;
  const scale = hours
    .map(
      (h, i) =>
        `<li class="ns-h${i >= before && i <= before + span ? " in" : ""}${i === before || i === before + span || h === 0 || i === 0 || i === hours.length - 1 ? " k" : ""}" style="grid-column:${i + 1}">${String(h).padStart(2, "0")}</li>`,
    )
    .join("");
  return `<figure class="nstrip" style="--cols:${cols}" aria-label="The night window: ${esc(start)} to ${esc(end)} ${esc(tz)}, ${span} hours">
  <p class="ns-at ns-out" style="grid-column:${from} / span ${Math.min(4, span)}"><span class="label">Clock out</span><span class="num">${esc(start)}</span></p>
  <p class="ns-at ns-rise" style="grid-column:${Math.max(from, to - 4)} / ${to}"><span class="label">Sunrise report</span><span class="num">${esc(end)}</span></p>
  <div class="ns-rail" aria-hidden="true"></div>
  <div class="ns-band" style="grid-column:${from} / ${to}" data-ns-band aria-hidden="true"><span class="ns-sun set"></span><span class="label">On shift · ${span} h</span><span class="ns-sun rise"></span></div>
  <ol class="ns-scale" aria-hidden="true">${scale}</ol>
</figure>`;
}
