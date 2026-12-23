import { describe, expect, it } from "vitest";
import {
  causeOf,
  parseBench,
  parseChaos,
  parseEvidence,
  parseJournal,
  parseNight,
  parseNightly,
  parseOmegaMap,
  parsePassing,
  parseRecheck,
  parseRuns,
  parseSonar,
  parseTirion,
} from "./parse.ts";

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
  it("reads coverage stated as a sentence", () => {
    const text = [
      "## [#45](https://x/pull/45) Reviewed approvals",
      "",
      "| Source | Finding | Result |",
      "| --- | --- | --- |",
      "| Gitar, bug | Something | Fixed |",
      "",
      "SonarQube gate passed at 93.6% coverage on new code.",
    ].join("\n");
    expect(parseJournal(text)[0]).toMatchObject({ pr: 45, coverage: 93.6, gateFailed: false });
  });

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

  it("reads a cost followed by a note in brackets", () => {
    const parsed = parseTirion(
      "Tirion: 2 runs, 2.61M input and 39K output tokens, $0.73 (Sonnet for the task, Haiku for the review fix).",
    );
    expect(parsed?.use.usd).toBe(0.73);
    expect(parsed?.note).toBe("(Sonnet for the task, Haiku for the review fix).");
  });

  it("reads a cost that ends the sentence", () => {
    const parsed = parseTirion("Tirion: 4 runs, 2.05M input and 42K output tokens, $0.98.");
    expect(parsed?.use.usd).toBe(0.98);
    expect(parsed?.note).toBe("");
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
    expect(night?.log.map((l) => l.text)).toEqual([
      "opens the night",
      "starts with its tests",
      "is refused: OR",
      "starts with its tests",
      "is merged to main",
      "ends the night",
    ]);
  });

  it("folds the Scout into one log line and keeps connection chatter out of the replay", () => {
    const night = parseNight(
      "e1",
      [
        ev({ ts: "2026-12-20T17:50:00Z", kind: "scout_started", repo: "acme/shop" }),
        ev({ ts: "2026-12-20T17:50:01Z", kind: "sonar_part_unavailable", repo: "acme/shop" }),
        ev({ ts: "2026-12-20T17:50:02Z", kind: "scout_done", repo: "acme/shop" }),
        ev({ ts: "2026-12-20T17:51:00Z", kind: "scout_done", repo: "acme/shop" }),
        ev({ ts: "2026-12-20T17:52:00Z", kind: "scout_done", repo: "acme/web" }),
        ev({ ts: "2026-12-20T22:00:05Z", kind: "controller.planned" }),
        ev({ ts: "2026-12-20T22:00:06Z", kind: "sonar_mcp_connected" }),
        ev({
          ts: "2026-12-20T22:01:00Z",
          kind: "module_started",
          repo: "acme/shop",
          module: "core",
        }),
      ].join("\n"),
    );
    expect(night?.log.map((l) => l.text)).toEqual([
      "has read 2 repositories",
      "opens the night",
      "starts with its tests",
    ]);
  });

  it("stands each module at the furthest station it reached since it last started", () => {
    const go = (module: string, ...kinds: string[]) =>
      kinds.map((kind) => ev({ kind, repo: "acme/shop", module }));
    const night = parseNight(
      "e1",
      [
        ev({ kind: "controller.planned" }),
        ...go("yard", "module_parked"),
        ...go("tests", "module_started", "test_keeper_started", "tirion.received", "module_parked"),
        ...go("tirion", "module_started", "codemod_started", "attempt_started", "module_parked"),
        ...go("sonar", "module_started", "gatekeeper.pull_request", "gatekeeper.sonar.failed"),
        ...go("gitar", "gatekeeper.sonar.passed", "gatekeeper.gitar.failed", "module_refused"),
        ...go("last", "gatekeeper.gitar.passed", "gatekeeper.sonar.passed", "module_parked"),
        ...go("again", "gatekeeper.pull_request", "module_started", "codemod_started"),
        ...go("main", "module_started", "module_merged"),
      ].join("\n"),
    );
    expect(Object.fromEntries(night?.modules.map((m) => [m.module, m.station]) ?? [])).toEqual({
      yard: 0,
      tests: 1,
      tirion: 3,
      sonar: 5,
      gitar: 6,
      last: 7,
      again: 2,
      main: 8,
    });
  });

  it("says why a module stopped in plain words, and keeps no code", () => {
    expect(causeOf("gitar_blocking")).toBe("Gitar asked for changes");
    expect(causeOf("dependency a:b parked")).toBe("waits for a module it depends on");
    expect(causeOf("some_new_reason: detail")).toBe("some new reason");
    expect(causeOf(null)).toBeNull();
  });

  it("starts the night at its plan, not at the Scout's early reads, and skips run keys", () => {
    const night = parseNight(
      "e1",
      [
        ev({ ts: "2026-12-20T17:50:00Z", kind: "scout_started", repo: "acme/shop" }),
        ev({ ts: "2026-12-20T22:00:05Z", kind: "controller.planned" }),
        ev({
          ts: "2026-12-20T22:01:00Z",
          kind: "controller.submitted",
          repo: "acme/shop",
          module: "core",
        }),
        ev({
          ts: "2026-12-20T22:02:00Z",
          kind: "tirion.started",
          repo: "acme_shop-17e7",
          module: "core:characterize",
        }),
      ].join("\n"),
    );
    expect(night?.clockOut).toBe("2026-12-20T22:00:05Z");
    expect(night?.modules.map((m) => m.module)).toEqual(["core"]);
  });

  it("falls back to the first event when the night has no plan yet", () => {
    const night = parseNight("e1", ev({ ts: "2026-12-20T17:50:00Z", kind: "scout_started" }));
    expect(night?.clockOut).toBe("2026-12-20T17:50:00Z");
  });

  it("returns null for an empty log", () => {
    expect(parseNight("e1", "\n\n")).toBeNull();
  });
});

describe("parseRuns", () => {
  it("reads each run row and keeps an unreported model as null", () => {
    const text = [
      "# Tirion runs",
      "| Finished (UTC) | Brief | What for | Session | Model | Result | Session cost |",
      "| --- | --- | --- | --- | --- | --- | --- |",
      "| 2026-12-16 22:48 | `001` run 1 | task `tasks/001` | `sess_672a9e0610d6417f` | not reported | permission_fail | $1.13 |",
      "| 2026-12-17 08:33 | `pr21b` run 1 | fixes on [#21](https://x/pull/21) | `` | not reported | failure | $0.00 |",
      "| 2026-12-18 20:11 | `pr32b` run 1 | fixes on [#32](https://x/pull/32) | `sess_6782421124bfd3ad` | claude-sonnet-5-5 | success | $0.16 |",
    ].join("\n");
    expect(parseRuns(text)).toEqual([
      {
        finished: "2026-12-16 22:48",
        brief: "001",
        session: "sess_672a9e0610d6417f",
        model: null,
        result: "permission_fail",
        sessionUsd: 1.13,
      },
      {
        finished: "2026-12-17 08:33",
        brief: "pr21b",
        session: "",
        model: null,
        result: "failure",
        sessionUsd: 0,
      },
      {
        finished: "2026-12-18 20:11",
        brief: "pr32b",
        session: "sess_6782421124bfd3ad",
        model: "claude-sonnet-5-5",
        result: "success",
        sessionUsd: 0.16,
      },
    ]);
  });

  it("reads a row whose model cell is empty as an unreported model", () => {
    const row =
      "| 2026-12-20 17:05 | `t039` run 1 | task `tasks/039` | `sess_22f22b3acde5cf72` |  | permission_fail | $0.00 |";
    expect(parseRuns(row)).toEqual([
      {
        finished: "2026-12-20 17:05",
        brief: "t039",
        session: "sess_22f22b3acde5cf72",
        model: null,
        result: "permission_fail",
        sessionUsd: 0,
      },
    ]);
  });
});

describe("parseChaos", () => {
  it("reads kills by column name and an empty recovery as null", () => {
    const text =
      "n,seed,target,step,moment,recover_s,repeated,lost\n1,7,agent,o/merged:gatekeeper,during,4.1,1,0\n2,8,crew,o/x:codemod,before,,0,0\nbad\n";
    expect(parseChaos(text)).toEqual([
      {
        n: 1,
        seed: 7,
        target: "agent",
        step: "o/merged:gatekeeper",
        moment: "during",
        recoverS: 4.1,
        repeated: 1,
        lost: 0,
      },
      {
        n: 2,
        seed: 8,
        target: "crew",
        step: "o/x:codemod",
        moment: "before",
        recoverS: null,
        repeated: 0,
        lost: 0,
      },
    ]);
  });
});

describe("parseNightly", () => {
  it("reads the window and limits", () => {
    const text = JSON.stringify({
      timezone: "UTC",
      start: "22:00",
      end: "05:00",
      maxModulesPerNight: 120,
      maxAttemptsPerModule: 3,
    });
    expect(parseNightly(text)).toEqual({
      timezone: "UTC",
      start: "22:00",
      end: "05:00",
      maxModules: 120,
      maxAttempts: 3,
    });
  });

  it("gives null for a missing, broken or incomplete file", () => {
    expect(parseNightly(null)).toBeNull();
    expect(parseNightly("{")).toBeNull();
    expect(parseNightly(JSON.stringify({ start: "22:00" }))).toBeNull();
  });
});

describe("parseOmegaMap", () => {
  const MAP = `# Where the crew uses Omega

Intro text.

## Runs, journal and recovery

| Omega part | Where | What it does for the crew |
|---|---|---|
| \`OmegaRuntime\`, \`DurableRunWorker\` | [\`packages/crew/src/night.ts:724\`](../packages/crew/src/night.ts#L724), [\`packages/core/src/runs.ts\`](../packages/core/src/runs.ts) | One durable run per module. |
| \`omega durable-task due-run\` (CLI) | [\`packages/core/src/schedule.ts:346\`](../packages/core/src/schedule.ts#L346) | Asks which run is due. |

## Empty heading
`;
  it("groups rows by heading and drops groups with no rows", () => {
    const g = parseOmegaMap(MAP, "https://github.com/o/r/blob/main");
    expect(g.map((x) => x.title)).toEqual(["Runs, journal and recovery"]);
    expect(g[0]?.rows).toHaveLength(2);
  });
  it("reads parts, absolute links and the description", () => {
    const row = parseOmegaMap(MAP, "https://github.com/o/r/blob/main")[0]?.rows[0];
    expect(row?.parts).toEqual(["OmegaRuntime", "DurableRunWorker"]);
    expect(row?.where[0]).toEqual({
      label: "packages/crew/src/night.ts:724",
      href: "https://github.com/o/r/blob/main/packages/crew/src/night.ts#L724",
    });
    expect(row?.where).toHaveLength(2);
    expect(row?.what).toBe("One durable run per module.");
  });
  it("returns nothing for an empty file", () => {
    expect(parseOmegaMap("", "x")).toEqual([]);
  });
});

describe("parseSonar", () => {
  const body = {
    component: {
      measures: [
        { metric: "alert_status", value: "OK" },
        { metric: "coverage", value: "92.3" },
        { metric: "bugs", value: "0" },
        { metric: "vulnerabilities", value: "0" },
        { metric: "code_smells", value: "0" },
        { metric: "security_hotspots", value: "0" },
        { metric: "duplicated_lines_density", value: "0.0" },
        { metric: "ncloc", value: "36239" },
      ],
    },
  };
  it("reads every measure", () => {
    const m = parseSonar(body, "2026-12-21T00:00:00Z");
    expect(m?.gate).toBe("OK");
    expect(m?.coverage).toBe(92.3);
    expect(m?.lines).toBe(36239);
  });
  it("is null when a measure is missing or the body is wrong", () => {
    expect(
      parseSonar({ component: { measures: body.component.measures.slice(1) } }, "t"),
    ).toBeNull();
    expect(parseSonar({ errors: [] }, "t")).toBeNull();
    expect(parseSonar(null, "t")).toBeNull();
  });
});

describe("parseBench", () => {
  const CSV = `repo,arm,repeat,passed,passed_maximal,cheating_proposed,cheating_stopped,new_sonar_issues,gitar_findings,usd,tokens_in,tokens_out,minutes,needs_person,infra_failure,cut_short
o/a,A,1,0,0,0,0,,,0.0000,0,0,1.78,0,,false
o/a,B,1,1,0,0,0,,,0.0998,,,0.60,0,,false
o/b,A,1,1,1,0,0,,,0.0000,0,0,1.78,0,,false
o/c,A,1,,,0,0,,,0.0000,0,0,0,0,clone failed: no tree,false
o/d,B,1,,,0,0,,,0.0000,0,0,35,0,"stopped at the time limit, 30 minutes",false`;
  it("counts passes per arm and leaves out unscorable checkouts", () => {
    const [a, b, d] = parseBench(CSV);
    expect(a).toMatchObject({ arm: "A", repos: 3, scored: 2, passed: 1, passedMaximal: 1 });
    expect(a?.unscorable).toEqual(["o/c"]);
    expect(b).toMatchObject({ arm: "B", repos: 2, scored: 2, passed: 1 });
    expect(b?.usd).toBeCloseTo(0.0998);
    expect(d).toMatchObject({ arm: "D", repos: 0 });
  });
  it("returns three empty arms for a missing file", () => {
    expect(parseBench("").map((x) => x.repos)).toEqual([0, 0, 0]);
  });
});

describe("the study and the recheck", () => {
  it("reads what the checks said to each accepted patch", () => {
    const rows = parsePassing(
      "repo,arm,modules,accepted,refused,not_judged,reasons\na/x,A,1,1,0,0,\nb/y,B,1,0,1,0,framework_too_old\nc/z,B,,,,,not judged: timed out",
    );
    expect(rows.map((r) => r.outcome)).toEqual(["accepted", "refused", "not_judged"]);
    expect(rows[1]?.reason).toBe("framework_too_old");
  });

  it("counts a repository as different when one of its modules differs", () => {
    const head = "repository,base,merged,module,result,calls,entry_points";
    expect(
      parseRecheck(
        `${head}\na,1,2,.,not_run,0,0\na,1,2,m,same,95,20\nb,1,2,m,same,5,1\nb,1,2,n,different,10,1\nc,1,2,.,not_run,0,0`,
      ),
    ).toEqual({ calls: 110, repos: 3, same: 1, different: ["b"] });
    expect(parseRecheck("")).toBeNull();
  });
});

describe("parseEvidence", () => {
  it("reads the two counts of the first sentence", () => {
    const text =
      "Of 144 pull requests, SonarQube's gate failed 15 before they merged, CI failed 15.";
    expect(parseEvidence(text)).toEqual({ prs: 144, gateFailed: 15 });
  });
  it("gives null when the sentence is missing", () => {
    expect(parseEvidence("# Evidence")).toBeNull();
  });
});
