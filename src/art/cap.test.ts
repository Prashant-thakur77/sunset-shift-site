import { describe, expect, it } from "vitest";
import { CAP_QUEUE, capModules, capPlay, capSay, capState, SOFT_STOP } from "./cap.ts";

describe("the cap illustration", () => {
  const mods = capModules();

  it("queues the nightly maximum and starts nothing at or after the soft stop", () => {
    expect(mods).toHaveLength(CAP_QUEUE);
    for (const m of mods) if (m.end !== null) expect(m.start).toBeLessThan(SOFT_STOP);
    const last = mods.filter((m) => m.end !== null).at(-1);
    expect(last?.end).toBeGreaterThan(100);
  });

  it("runs one module at a time", () => {
    const running = (s: number) => mods.filter((m) => capState(m, s) === "running").length;
    for (const s of [0, 10, 50, 79, 90, 99]) expect(running(s)).toBe(1);
  });

  it("holds the rest of the queue at 80% and parks the module in flight at 100%", () => {
    expect(mods.filter((m) => capState(m, 79) === "held")).toHaveLength(0);
    expect(mods.filter((m) => capState(m, 80) === "held").length).toBeGreaterThan(0);
    expect(mods.filter((m) => capState(m, 100) === "parked")).toHaveLength(1);
    expect(capSay(100)).toMatch(/^Cap reached\. Module 11 stops/);
    expect(capSay(85)).toMatch(/^Soft stop\. No new module starts; module 11 may finish/);
    expect(capSay(0)).toMatch(/^0% of the cap spent\. Module 1 running/);
  });

  it("renders the starting state without script", () => {
    const html = capPlay(64);
    expect(html).toContain('value="64"');
    expect(html).toContain("Module 9 running");
    expect(html).toContain("not a recorded night");
  });
});
