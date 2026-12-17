import { describe, expect, it } from "vitest";
import { parseJournal, parseNight, parseTirion } from "./parse.ts";

const JOURNAL = `# Build journal

## [#2](https://github.com/o/r/pull/2) Pre-flight checks

| Source | Finding | Result |
| --- | --- | --- |
| Gitar, quality | A test opened a real connection | Fixed |
| SonarQube | Gate failed at 67.5% coverage, helper programs counted | Listed as test sources |
| SonarQube | Gate passed, 98.3% coverage on new code | |

Tirion: 4 runs, 2.05M input and 42K output tokens, $0.98.

## [#21](https://github.com/o/r/pull/21) JUnit 5 pack

Tirion: 20 runs in 8 sessions, 16.80M input and 165K output tokens, $7.72. One recipe run was repeated by hand.
`;

describe("parseJournal", () => {
  it("reads every entry with its findings, coverage and cost", () => {
    const [a, b] = parseJournal(JOURNAL);
    expect(a).toMatchObject({
      pr: 2,
      title: "Pre-flight checks",
      coverage: 98.3,
      gateFailed: true,
    });
    expect(a?.findings).toHaveLength(3);
    expect(b?.gateFailed).toBe(false);
    expect(a?.tirion).toEqual({
      runs: 4,
      sessions: null,
      inputTokens: 2_050_000,
      outputTokens: 42_000,
      usd: 0.98,
    });
    expect(b?.tirion?.sessions).toBe(8);
    expect(b?.note).toBe("One recipe run was repeated by hand.");
  });
});

describe("parseTirion", () => {
  it("returns null for a line without a cost", () => {
    expect(parseTirion("Tirion: not recorded.")).toBeNull();
  });
});

const ev = (o: Record<string, unknown>) =>
  JSON.stringify({ ts: "2026-12-20T18:40:00Z", agent: "controller", ...o });

describe("parseNight", () => {
  it("ends each module in its last state and counts them", () => {
    const night = parseNight(
      "e1",
      [
        ev({ kind: "controller.planned" }),
        ev({ kind: "module_started", repo: "acme/shop", module: "services/web" }),
        ev({
          kind: "module_refused",
          repo: "acme/shop",
          module: "services/web",
          data: { reason: "OR" },
        }),
        ev({ kind: "module_started", repo: "acme/shop", module: "core" }),
        ev({
          kind: "module_merged",
          repo: "acme/shop",
          module: "core",
          data: { pullRequest: "7" },
        }),
        ev({ kind: "controller.heartbeat", data: { spentUsd: 3.5 } }),
        "not json",
        ev({ ts: "2026-12-21T01:00:00Z", kind: "controller.night_ended" }),
      ].join("\n"),
    );
    expect(night?.counts).toMatchObject({ merged: 1, refused: 1 });
    expect(night?.modules.find((m) => m.module === "services/web")?.reason).toBe("OR");
    expect(night?.spentUsd).toBe(3.5);
    expect(night?.sunrise).toBe("2026-12-21T01:00:00Z");
    expect(night?.log.some((l) => l.kind === "controller.heartbeat")).toBe(false);
  });

  it("returns null for an empty log", () => {
    expect(parseNight("e1", "\n\n")).toBeNull();
  });
});
