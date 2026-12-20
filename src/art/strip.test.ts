import { describe, expect, it } from "vitest";
import { nightStrip } from "./strip.ts";

describe("nightStrip", () => {
  it("shades the window across midnight and labels its length", () => {
    const html = nightStrip("22:00", "05:00", "UTC");
    expect(html).toContain("7 h");
    expect(html.match(/class="ns-h in/g)).toHaveLength(8);
    expect(html).toContain(">19<");
    expect(html).toContain(">08<");
    expect(html).toContain('style="grid-column:4 / 11"');
  });

  it("handles a window inside one day", () => {
    expect(nightStrip("01:00", "06:00", "UTC")).toContain("5 h");
  });
});
