import { describe, expect, it } from "vitest";
import { alternate } from "./paper.ts";

describe("alternate", () => {
  it("prints every other section on paper, starting with the first", () => {
    const html =
      '<section class="phead"></section><section class="section"></section><section class="section run-sec" id="a"></section><section class="section"></section>';
    expect(alternate(html)).toBe(
      '<section class="phead"></section><section class="section paper"></section><section class="section run-sec" id="a"></section><section class="section paper"></section>',
    );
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
