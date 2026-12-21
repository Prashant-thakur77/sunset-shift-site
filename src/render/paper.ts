import { bandsMarkup } from "../art/band.ts";

/**
 * Night and paper share each page. A section with words beside an instrument (a two-column split) is
 * printed half on night and half on paper, the paper half swapping sides from one such section to the
 * next; on a phone, where the columns stack, it becomes a whole paper section. Every other section
 * takes its turn: paper, then night. Each paper area carries a sky band at its edges, a sunrise coming
 * out of night and a sunset going back into it. A section marked `data-night` (a night's replay)
 * always stays night. The Proof page is paper throughout and skips this.
 */
export function alternate(html: string): string {
  let n = 0;
  let duo = 0;
  return html
    .split(/(?=<section class="section)/)
    .map((part) =>
      part.replace(
        /^<section class="section( [^"]*)?"([^>]*)>/,
        (_m, rest: string | undefined, attrs: string) => {
          n += 1;
          const cls = `section${rest ?? ""}`;
          if (attrs.includes("data-night")) return `<section class="${cls}"${attrs}>`;
          if (/class="(sec-split|split il-split)"/.test(part)) {
            duo += 1;
            const side = duo % 2 === 1 ? "duo-r" : "duo-l";
            return `<section class="${cls} paper duo ${side}"${attrs}>${bandsMarkup(n)}<div class="duo-bg" aria-hidden="true">${bandsMarkup(n + 5)}</div>`;
          }
          return n % 2 === 1
            ? `<section class="${cls} paper"${attrs}>${bandsMarkup(n)}`
            : `<section class="${cls}"${attrs}>`;
        },
      ),
    )
    .join("");
}
