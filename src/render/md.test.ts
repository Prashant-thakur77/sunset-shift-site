import { describe, expect, it } from "vitest";
import { grounds } from "./docs.ts";
import { block, columns, inline, parseDoc, resolver, slug } from "./md.ts";

const link = resolver(
  "docs/sponsors/tirion.md",
  new Map([["docs/sponsors/omega.md", "/stack/omega/"]]),
  "https://github.com/o/r",
);

describe("documents as pages", () => {
  it("sends a link to a page when there is one, otherwise to the file", () => {
    expect(link("omega.md#runs")).toBe("/stack/omega/#runs");
    expect(link("../../packages/a.ts#L3")).toBe(
      "https://github.com/o/r/blob/main/packages/a.ts#L3",
    );
    expect(link("https://x.dev/")).toBe("https://x.dev/");
  });
  it("escapes text and keeps code apart from the other marks", () => {
    expect(inline("a <b> `x **y**` **z**", link)).toBe(
      "a &lt;b&gt; <code>x **y**</code> <strong>z</strong>",
    );
    expect(inline("[`a.ts`](omega.md)", link)).toBe(
      '<a class="link" href="/stack/omega/"><code>a.ts</code></a>',
    );
  });
  it("shows a picture of the repository from this site's own copy", () => {
    expect(inline("![A <report>](../img/discord-report.png)", link)).toBe(
      '<img class="shot" src="/img/discord-report.png" alt="A &lt;report&gt;" loading="lazy">',
    );
  });
  it("reads headings, tables, lists and wrapped lines", () => {
    const d = parseDoc(
      "# T\n\nintro\nmore\n\n## One, two\n\n| a | b |\n| --- | --- |\n| 1 | x \\| y |\n\n- i\n  j\n- k\n\n### Sub\n\n```sh\nrun\n```\n",
    );
    expect(d.title).toBe("T");
    expect(d.intro).toEqual([{ kind: "p", text: "intro more" }]);
    expect(d.chapters[0]?.id).toBe("one-two");
    expect(d.chapters[0]?.blocks).toEqual([
      { kind: "table", head: ["a", "b"], rows: [["1", "x | y"]] },
      { kind: "list", ordered: false, items: ["i j", "k"] },
      { kind: "h3", text: "Sub" },
      { kind: "code", text: "run" },
    ]);
  });
  it("labels each cell so a narrow screen can stack the row", () => {
    const html = block({ kind: "table", head: ["a", "b"], rows: [["1", "2"]] }, link);
    expect(html).toContain('<td data-l="b">2</td>');
    expect(slug("It's `x`, done")).toBe("its-x-done");
  });
});

describe("grounds", () => {
  const chapter = (title: string, size: number) => ({
    title,
    id: title,
    blocks: [{ kind: "p" as const, text: "x".repeat(size) }],
  });
  const shape = (sizes: number[]) =>
    grounds(sizes.map((s, i) => chapter(`c${i}`, s))).map((g) => g.length);

  it("lets short chapters share a ground and keeps long ones apart", () => {
    expect(shape([400, 400, 900, 2000, 1600])).toEqual([3, 1, 1]);
  });
  it("puts a short last chapter with the one before", () => {
    expect(shape([2000, 1800, 200])).toEqual([1, 2]);
    expect(shape([])).toEqual([0]);
  });
});

describe("columns", () => {
  it("gives room to the longest word and to the longer text", () => {
    const [a, b] = columns([["SqliteDurableRunStore", "night.ts"]]);
    expect(a).toBeGreaterThan(b ?? 100);
    const [c, d] = columns([["short", "a text ".repeat(20)]]);
    expect(d).toBeGreaterThan((c ?? 100) * 2);
    expect(columns([])).toEqual([]);
  });
});
