import { describe, expect, it } from "vitest";
import { legs, timeCard, took, totalSeconds } from "../src/art/timecard.ts";
import { parseMigration } from "./migration.ts";

const at = (s: number) => new Date(Date.UTC(2026, 11, 22, 23, 0, s)).toISOString();
const ev = (s: number, kind: string, data: object = {}, module = "g:a") =>
  JSON.stringify({ ts: at(s), agent: "x", kind, repo: "fleet/app", module, data });

const WAY = [
  ev(0, "characterize_started"),
  ev(4, "characterize_done", { state: "captured" }),
  ev(4, "codemod_started"),
  ev(20, "codemod_patch", { changedFiles: ["pom.xml", "Dockerfile"] }),
  ev(23, "residue", { compileErrors: 0, failingTests: 3 }),
  ev(24, "tirion.started"),
  ev(90, "tirion.settled", { usd: 0.25 }),
  ev(91, "tirion.started"),
  ev(110, "tirion.settled", { usd: 0.05 }),
  ev(111, "challenge_started"),
  ev(112, "check_finished", { check: "frozen_oracle", status: "passed" }),
  ev(113, "check_finished", {
    check: "golden",
    status: "passed",
    detail: "3 calls of 3 entry points; 0 unstable",
  }),
  ev(114, "check_finished", { check: "pit", status: "passed", detail: "killed 0 of 3 (0.0%)" }),
  ev(115, "module_passed"),
  ev(130, "gatekeeper.pull_request", { prNumber: 7 }),
  ev(180, "gatekeeper.gitar.passed", { verdict: "Approved" }),
  ev(400, "gatekeeper.sonar.passed", { findings: 0 }),
  ev(410, "release_gate.check_passed"),
  ev(412, "approval_requested"),
  ev(900, "controller.approval_seen", { decision: "approved" }),
  ev(910, "gatekeeper.sonar.passed", { findings: 0 }),
  ev(960, "module_merged"),
];

describe("parseMigration", () => {
  it("reads one merged module's way to main and leaves out the gates read again after the yes", () => {
    const m = parseMigration("2026-12-22", WAY.join("\n"));
    expect(m).toMatchObject({ repo: "fleet/app", pullRequest: 7 });
    expect(m?.usd).toBeCloseTo(0.3);
    expect(m?.punches.map((p) => p.station)).toEqual([
      "Tests",
      "Recipe",
      "Tirion",
      "Challenger",
      "Pull request",
      "Gitar",
      "SonarQube",
      "Release gate",
      "Approval",
      "Approval",
      "Main",
    ]);
    expect(m?.punches[1]?.line).toBe("changes 2 files and leaves 3 failing tests");
    expect(m?.punches[2]).toMatchObject({ seconds: 87, line: expect.stringContaining("$0.30") });
    expect(m?.punches[3]?.line).toBe(
      "every original test passes, 3 recorded calls answer as before",
    );
  });

  it("prefers a module that was turned back over a smooth one, and keeps the refusal", () => {
    const back = [
      ...WAY.slice(0, 15),
      ev(200, "triage_decision", {
        rule: "gate_findings",
        findings: ["verdict: Changes requested", "Bug: Parent downgraded"],
      }),
      ...WAY.slice(15),
    ].map((l) => l.replace('"g:a"', '"g:b"'));
    const m = parseMigration("2026-12-22", [...WAY, ...back].join("\n"));
    expect(m?.module).toBe("g:b");
    expect(m?.punches.find((p) => p.tone === "refused")?.line).toBe("Parent downgraded");
  });

  it("is null when nothing merged, and skips lines that are not JSON", () => {
    expect(parseMigration("2026-12-22", [...WAY.slice(0, -1), '{"ts":'].join("\n"))).toBeNull();
  });
});

describe("the time card", () => {
  it("splits the time between crew, gates and person, and the parts add up to the whole", () => {
    const m = parseMigration("2026-12-22", WAY.join("\n"));
    if (m === null) throw new Error("no migration");
    const parts = legs(m.punches);
    expect(parts.map((l) => [l.who, l.seconds])).toEqual([
      ["crew", 171],
      ["gates", 297],
      ["person", 488],
    ]);
    expect(parts.reduce((n, l) => n + l.seconds, 0)).toBe(totalSeconds(m));
    expect(timeCard(m)).toContain("https://github.com/fleet/app/pull/7");
  });

  it("says durations in words", () => {
    expect([took(9), took(60), took(348), took(7260)]).toEqual([
      "9 s",
      "1 min",
      "5 min 48 s",
      "2 h 1 min",
    ]);
  });
});
