/**
 * Night and paper take turns down a page: the first section after the page head is printed on cream
 * paper, the next stays night, and so on. A section marked `data-night` (a night's replay) always
 * stays night but still takes its turn. The Proof page is paper throughout and skips this.
 */
export function alternate(html: string): string {
  let n = 0;
  return html.replace(
    /<section class="section( [^"]*)?"([^>]*)>/g,
    (_m, rest: string | undefined, attrs: string) => {
      n += 1;
      const paper = n % 2 === 1 && !attrs.includes("data-night");
      return `<section class="section${rest ?? ""}${paper ? " paper" : ""}"${attrs}>`;
    },
  );
}
