import { esc } from "../art/svg.ts";

/** A slug as GitHub makes it, so an anchor in a document also works here. */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*]/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .replace(/ /g, "-");
}

/** Turns a link of a document at `from` into a page of this site or a file on GitHub. */
export type Resolve = (href: string) => string;

export function resolver(from: string, pages: ReadonlyMap<string, string>, repo: string): Resolve {
  return (href) => {
    if (/^(https?:|mailto:|#)/.test(href)) return href;
    const [path = "", hash] = href.split("#");
    const parts = from.split("/").slice(0, -1);
    for (const p of path.split("/")) {
      if (p === "..") parts.pop();
      else if (p !== "." && p !== "") parts.push(p);
    }
    const file = parts.join("/");
    const page = pages.get(file);
    const tail = hash === undefined ? "" : `#${hash}`;
    return page === undefined ? `${repo}/blob/main/${file}${tail}` : `${page}${tail}`;
  };
}

/** Inline marks: code, bold, links, and pictures from the repository's docs/img folder. Everything else is escaped. */
export function inline(text: string, link: Resolve): string {
  const code: string[] = [];
  const held = text.replace(/`([^`]+)`/g, (_m, c: string) => {
    code.push(`<code>${esc(c)}</code>`);
    return `\u0001${code.length - 1}\u0001`;
  });
  return esc(held)
    .replace(
      /!\[([^\]]+)\]\((?:[^)\s]*\/)?img\/([\w-]+\.png)\)/g,
      '<img class="shot" src="/img/$2" alt="$1" loading="lazy">',
    )
    .replace(
      /\[([^\]]+)\]\(([^)\s]+)\)/g,
      (_m, t: string, h: string) => `<a class="link" href="${esc(link(h))}">${t}</a>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .split("\u0001")
    .map((s, i) => (i % 2 === 1 ? (code[Number(s)] ?? "") : s))
    .join("");
}

export type Block =
  | { kind: "p" | "quote" | "h3"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "code"; text: string }
  | { kind: "table"; head: string[]; rows: string[][] };

export interface Chapter {
  title: string;
  id: string;
  blocks: Block[];
}

export interface Doc {
  title: string;
  /** What stands before the first second-level heading. */
  intro: Block[];
  chapters: Chapter[];
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replaceAll("\\|", "|"));

/** Reads the parts of Markdown the repository's documents use. */
export function parseDoc(source: string): Doc {
  const lines = source.split("\n");
  const doc: Doc = { title: "", intro: [], chapters: [] };
  let into = doc.intro;
  let i = 0;
  const at = () => lines[i] ?? "";
  const starts = (l: string) => /^(#{1,3} |\||```|> ?|[-*] |\d+\. )/.test(l);
  while (i < lines.length) {
    const line = at();
    const h = /^(#{1,3}) (.+)$/.exec(line);
    if (line.trim() === "" || line.startsWith("<!--")) i += 1;
    else if (h !== null) {
      const title = h[2] ?? "";
      if (h[1] === "#") doc.title = title;
      else if (h[1] === "##") {
        const chapter = { title, id: slug(title), blocks: [] };
        doc.chapters.push(chapter);
        into = chapter.blocks;
      } else into.push({ kind: "h3", text: title });
      i += 1;
    } else if (line.startsWith("```")) {
      const body: string[] = [];
      for (i += 1; i < lines.length && !at().startsWith("```"); i += 1) body.push(at());
      i += 1;
      into.push({ kind: "code", text: body.join("\n") });
    } else if (line.startsWith("|")) {
      const rows: string[][] = [];
      for (; at().startsWith("|"); i += 1) rows.push(cells(at()));
      into.push({ kind: "table", head: rows[0] ?? [], rows: rows.slice(2) });
    } else if (line.startsWith(">")) {
      const body: string[] = [];
      for (; at().startsWith(">"); i += 1) body.push(at().replace(/^> ?/, ""));
      into.push({ kind: "quote", text: body.join(" ") });
    } else if (/^([-*]|\d+\.) /.test(line)) {
      const ordered = /^\d/.test(line);
      const items: string[] = [];
      for (; /^([-*]|\d+\.) /.test(at()) || /^ {2,}\S/.test(at()); i += 1) {
        const m = /^(?:[-*]|\d+\.) (.*)$/.exec(at());
        if (m !== null) items.push(m[1] ?? "");
        else items[items.length - 1] += ` ${at().trim()}`;
      }
      into.push({ kind: "list", ordered, items });
    } else {
      const body = [line.trim()];
      for (i += 1; i < lines.length && at().trim() !== "" && !starts(at()); i += 1)
        body.push(at().trim());
      into.push({ kind: "p", text: body.join(" ") });
    }
  }
  return doc;
}

/** Column widths in percent: room for the longest word, then for the amount of text. */
export function columns(rows: readonly string[][]): number[] {
  const count = Math.max(0, ...rows.map((r) => r.length));
  const wants = Array.from({ length: count }, (_x, n) => {
    const texts = rows.map((r) =>
      (r[n] ?? "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*]/g, ""),
    );
    const longest = Math.max(4, ...texts.flatMap((t) => t.split(/[\s/-]+/)).map((w) => w.length));
    const mean = texts.reduce((sum, t) => sum + t.length, 0) / Math.max(1, texts.length);
    return Math.max(Math.min(longest, 34) * 1.15 + 3, Math.sqrt(mean) * 3.4);
  });
  const all = wants.reduce((sum, w) => sum + w, 0);
  return wants.map((w) => Math.round((w / all) * 100));
}

function table(b: { head: string[]; rows: string[][] }, link: Resolve): string {
  const head = b.head.some((c) => c !== "")
    ? `<thead><tr>${b.head.map((c) => `<th scope="col">${inline(c, link)}</th>`).join("")}</tr></thead>`
    : "";
  const body = b.rows
    .map(
      (r) =>
        `<tr>${r
          .map((c, n) => {
            const label = b.head[n] ?? "";
            return n === 0
              ? `<th scope="row">${inline(c, link)}</th>`
              : `<td${label === "" ? "" : ` data-l="${esc(label.replace(/[`*]/g, ""))}"`}>${inline(c, link)}</td>`;
          })
          .join("")}</tr>`,
    )
    .join("");
  const widths = columns(b.rows)
    .map((w) => `<col style="width:${w}%">`)
    .join("");
  return `<div class="dt" data-cols="${b.head.length}"><table><colgroup>${widths}</colgroup>${head}<tbody>${body}</tbody></table></div>`;
}

export function block(b: Block, link: Resolve): string {
  switch (b.kind) {
    case "p":
      return `<p>${inline(b.text, link)}</p>`;
    case "h3":
      return `<h3 class="h3" id="${slug(b.text)}">${inline(b.text, link)}</h3>`;
    case "quote":
      return `<blockquote class="dq">${inline(b.text, link)}</blockquote>`;
    case "code":
      return `<pre class="code" data-copy tabindex="0"><code>${esc(b.text)}</code></pre>`;
    case "list": {
      const tag = b.ordered ? "ol" : "ul";
      return `<${tag} class="dl">${b.items.map((x) => `<li>${inline(x, link)}</li>`).join("")}</${tag}>`;
    }
    case "table":
      return table(b, link);
  }
}
