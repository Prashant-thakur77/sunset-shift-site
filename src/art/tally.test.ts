import { describe, expect, it } from "vitest";
import type { ChaosKill, JournalEntry } from "../data/model.ts";
import { benchArms, killLedger, readSoak, registerPlate, soakTally } from "./tally.ts";

const entry = (pr: number, findings: JournalEntry["findings"]): JournalEntry => ({
  pr,
  url: `https://example.invalid/${pr}`,
  title: "t",
  findings,
  coverage: null,
  gateFailed: false,
  tirion: null,
  note: "",
});

describe("tallies from the journal", () => {
  const journal = [
    entry(28, [{ source: "SonarQube", finding: "Gate passed", result: "" }]),
    entry(27, [
      {
        source: "Soak",
        finding: "20 kills, seed 7",
        result: "0 side effects repeated, 0 modules lost",
      },
      {
        source: "Control",
        finding: "5 kills, seed 7, reconcile turned off",
        result: "3 side effects repeated.",
      },
    ]),
  ];

  it("reads the newest soak with its control run", () => {
    expect(readSoak(journal)).toEqual({
      pr: 27,
      seed: 7,
      soak: { kills: 20, repeated: 0 },
      control: { kills: 5, repeated: 3 },
    });
    expect(readSoak([journal[0] as JournalEntry])).toBeNull();
  });

  it("draws one cross per kill and one lamp per repeated write", () => {
    const html = soakTally(journal);
    expect(html.match(/class="k-mark"/g)).toHaveLength(25);
    expect(html.match(/class="k-lamp"/g)).toHaveLength(3);
    expect(html).toContain("pull request #27");
    expect(soakTally([])).toBe("");
  });

  it("draws the benchmark dark and the register plate from facts", () => {
    expect(benchArms(30).match(/<li /g)).toHaveLength(3);
    expect(benchArms(30)).toContain("3 setups × 30 repositories");
    expect(
      registerPlate({ prs: 23, gateFailed: 4, findings: 101, fixed: 80, runs: 143 }),
    ).toContain(">23<");
  });
});

describe("killLedger", () => {
  const kill = (over: Partial<ChaosKill>): ChaosKill => ({
    n: 1,
    seed: 7,
    target: "agent",
    step: "o/merged:gatekeeper",
    moment: "during",
    recoverS: 4.1,
    repeated: 0,
    lost: 0,
    ...over,
  });

  it("writes one row per kill in plain words", () => {
    const html = killLedger(
      [kill({}), kill({ seed: 8, target: "tirion", step: "o/refused:codemod" })],
      [],
    );
    expect(html.match(/<tr>/g)?.length).toBe(3);
    expect(html).toContain("One agent");
    expect(html).toContain("Gatekeeper");
    expect(html).toContain("Tirion worker");
    expect(html).toContain("Codemod");
    expect(html).toContain("4.1 s");
    expect(html).not.toContain("kl-ctlbody");
  });

  it("marks control rows and writes sent twice", () => {
    const html = killLedger([kill({})], [kill({ repeated: 2, recoverS: null })]);
    expect(html).toContain("kl-ctlbody");
    expect(html).toContain("<strong>2</strong>");
    expect(html).toContain("never");
  });

  it("is empty without a soak", () => {
    expect(killLedger([], [kill({})])).toBe("");
  });
});
