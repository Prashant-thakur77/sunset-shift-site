import { esc } from "./svg.ts";

/** A rubber stamp. The tilt is fixed per word so it never looks random from page to page. */
export function stamp(word: "MERGED" | "REFUSED" | "PARKED", sub = ""): string {
  const tone =
    word === "MERGED" ? "var(--merged)" : word === "REFUSED" ? "var(--refused)" : "var(--parked)";
  const tilt = word === "MERGED" ? -6 : word === "REFUSED" ? 5 : -3;
  return `<span class="stamp" style="--tone:${tone};--tilt:${tilt}deg"><span class="plate-t">${word}</span>${
    sub === "" ? "" : `<span class="stamp-sub">${esc(sub)}</span>`
  }</span>`;
}
