import { describe, expect, it } from "vitest";
import { killPoints } from "./kill.ts";
import { board } from "./track.ts";

describe("board", () => {
  it("joins only merged modules to main; the rest stop at a buffer", () => {
    const svg = board([
      { id: "01", label: "a", state: "merged" },
      { id: "02", label: "b", state: "refused" },
      { id: "03", label: "c", state: "parked" },
    ]);
    expect(svg.match(/class="buffer-stop"/g)).toHaveLength(2);
    expect(svg).toMatch(/data-state="merged">\s*<path class="rail"[^>]* d="M[^"]*Q/);
    expect(svg).not.toMatch(/data-state="refused">\s*<path class="rail"[^>]* d="M[^"]*Q/);
  });
});

describe("killPoints", () => {
  it("marks seven kills and states the outcome once per row", () => {
    const html = killPoints();
    expect(html.match(/kp-x/g)).toHaveLength(7);
    expect(html.match(/Ends once, 0 repeats/g)).toHaveLength(2);
  });
});
