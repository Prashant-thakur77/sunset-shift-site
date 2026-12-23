/** Writes the entry file of every document page, from the list in `src/render/docs.ts`. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { esc } from "../src/art/svg.ts";
import { DOC_PAGES } from "../src/render/docs.ts";

const SITE = "https://sunset-shift.prashantthakur.dev";
const base = readFileSync("stack/index.html", "utf8");
for (const p of DOC_PAGES) {
  const title = `${p.group === "read" ? p.short : p.title.replace(/\.$/, "")} · Sunset Shift`;
  const html = base
    .replace(/<title>.*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(`${p.label}. ${p.line}.`)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(
      /(<meta property="og:description" content=")[^"]*/,
      `$1${esc(`${p.label}. ${p.line}.`)}`,
    )
    .replaceAll(`${SITE}/stack/`, `${SITE}${p.path}`)
    .replace('data-page="stack"', 'data-page="doc"')
    .replace("<!--@header /stack/-->", `<!--@header ${p.path}-->`)
    .replace("<!--@render stack-->", `<!--@render ${p.key}-->`);
  mkdirSync(`.${p.path}`, { recursive: true });
  writeFileSync(`.${p.path}index.html`, html);
}
const map = readFileSync("public/sitemap.xml", "utf8")
  .split("\n")
  .filter((l) => !DOC_PAGES.some((p) => l.includes(`${SITE}${p.path}<`)))
  .join("\n");
writeFileSync(
  "public/sitemap.xml",
  map.replace(
    "</urlset>",
    `${DOC_PAGES.map((p) => `  <url><loc>${SITE}${p.path}</loc></url>`).join("\n")}\n</urlset>`,
  ),
);
