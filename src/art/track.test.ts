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

describe("board gates", () => {
  it("puts every gate on the approach, before MAIN begins", () => {
    const svg = board([{ id: "01", label: "a", state: "merged" }]);
    const mainX = Number(/class="rail main"[^>]* x1="([\d.]+)"/.exec(svg)?.[1]);
    const gateXs = [...svg.matchAll(/class="gate-lamp" cx="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(gateXs).toHaveLength(5);
    expect(Math.max(...gateXs)).toBeLessThan(mainX);
  });
});

describe("killPoints", () => {
  it("marks seven kills and states the outcome once per row", () => {
    const html = killPoints();
    expect(html.match(/kp-x/g)).toHaveLength(7);
    expect(html.match(/Ends once, 0 repeats/g)).toHaveLength(2);
  });
});
