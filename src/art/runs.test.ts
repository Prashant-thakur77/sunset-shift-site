import { describe, expect, it } from "vitest";
import type { TirionRun } from "../data/model.ts";
import { family, runBars, runStrip, runTotals } from "./runs.ts";

const run = (over: Partial<TirionRun>): TirionRun => ({
  finished: "2026-12-16 22:48",
  brief: "001",
  session: "sess_a",
  model: "claude-sonnet-5-5",
  result: "success",
  sessionUsd: 1,
  ...over,
});

describe("family", () => {
  it("names the model family and keeps an unreported model apart", () => {
    expect(family("claude-opus-5-5")).toBe("opus");
    expect(family("claude-haiku-5-5")).toBe("haiku");
    expect(family("claude-sonnet-5-5")).toBe("sonnet");
    expect(family(null)).toBe("none");
    expect(family("other")).toBe("none");
  });
});

describe("runBars", () => {
  it("turns cumulative session costs into the cost of each run", () => {
    const bars = runBars([
      run({ sessionUsd: 1.13, result: "permission_fail", model: null }),
      run({ sessionUsd: 1.6 }),
      run({ session: "sess_b", sessionUsd: 0.46 }),
      run({ sessionUsd: 2.42 }),
      run({ session: "", sessionUsd: 0 }),
    ]);
    expect(bars.map((b) => Number(b.usd.toFixed(2)))).toEqual([1.13, 0.47, 0.46, 0.82, 0]);
    expect(bars.map((b) => b.ok)).toEqual([false, true, true, true, true]);
    const t = runTotals(bars);
    expect(t.sessions).toBe(2);
    expect(Number(t.usd.toFixed(2))).toBe(2.88);
    expect(t.byFamily.none.runs).toBe(1);
  });

  it("never counts a falling session figure as negative", () => {
    const bars = runBars([run({ sessionUsd: 2 }), run({ sessionUsd: 1.5 })]);
    expect(bars[1]?.usd).toBe(0);
  });
});

describe("runStrip", () => {
  it("is empty without runs", () => {
    expect(runStrip([])).toBe("");
  });

  it("draws one bar per run on both layouts, hollow for early stops", () => {
    const html = runStrip([
      run({}),
      run({ finished: "2026-12-17 01:00", result: "failure", sessionUsd: 1.5 }),
    ]);
    expect(html.match(/class="rb"/g)?.length).toBe(4);
    expect(html).toContain('fill="none" stroke="var(--m-sonnet)"');
    expect(html).toContain("2 Tirion runs in 1 sessions, $1.50 in all; 1 stopped early.");
    expect(html).toContain("16 Dec");
    expect(html).toContain("17 Dec");
  });
});
