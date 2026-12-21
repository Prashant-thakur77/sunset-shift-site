import { describe, expect, it } from "vitest";
import { alternate } from "./paper.ts";

describe("alternate", () => {
  it("prints every other section on paper, starting with the first", () => {
    const html =
      '<section class="phead"></section><section class="section"></section><section class="section run-sec" id="a"></section><section class="section"></section>';
    const out = alternate(html);
    expect(out.match(/class="section paper"/g)).toHaveLength(2);
    expect(out).toContain('<section class="section run-sec" id="a">');
  });

  it("gives each paper section a sunrise and a sunset band", () => {
    const out = alternate('<section class="section"></section>');
    expect(out).toContain('class="band band-rise"');
    expect(out).toContain('class="band band-set"');
  });

  it("keeps a section marked data-night on night ground", () => {
    expect(alternate('<section class="section watch" data-night></section>')).toBe(
      '<section class="section watch" data-night></section>',
    );
  });

  it("leaves a page without sections alone", () => {
    expect(alternate('<section class="phead nf"></section>')).toBe(
      '<section class="phead nf"></section>',
    );
  });
});
