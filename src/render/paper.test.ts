import { describe, expect, it } from "vitest";
import { alternate } from "./paper.ts";

const full = '<section class="section"><p>words</p></section>';
const split =
  '<section class="section"><div class="sec-split"><div></div><div></div></div></section>';

describe("alternate", () => {
  it("prints every other plain section on paper, starting with the first", () => {
    const out = alternate(`<section class="phead"></section>${full}${full}${full}`);
    expect(out.match(/class="section paper"/g)).toHaveLength(2);
  });

  it("gives each paper section a sunrise and a sunset band", () => {
    const out = alternate(full);
    expect(out).toContain('class="band band-rise"');
    expect(out).toContain('class="band band-set"');
  });

  it("prints split sections half and half, swapping the paper side each time", () => {
    const out = alternate(`${split}${split}${split}`);
    expect(out.match(/duo duo-r/g)).toHaveLength(2);
    expect(out.match(/duo duo-l/g)).toHaveLength(1);
    expect(out.match(/class="duo-bg"/g)).toHaveLength(3);
  });

  it("knows the lever section is split", () => {
    expect(
      alternate('<section class="section"><div class="split il-split"></div></section>'),
    ).toContain("duo duo-r");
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
