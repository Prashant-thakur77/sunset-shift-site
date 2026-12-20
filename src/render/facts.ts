import { runBars, runTotals } from "../art/runs.ts";
import type { SiteData } from "../data/model.ts";

/** Numbers about how the crew was built, all read from the build journal. */
export function buildFacts(data: SiteData) {
  const prs = data.journal.length;
  const withCov = data.journal.filter((e) => e.coverage !== null);
  const minCov = withCov.length === 0 ? null : Math.min(...withCov.map((e) => e.coverage ?? 100));
  // Every run counts, failed ones included, so this matches docs/tirion-runs.md and the Built page.
  const usd =
    data.runs.length > 0
      ? runTotals(runBars(data.runs)).usd
      : data.journal.reduce((sum, e) => sum + (e.tirion?.usd ?? 0), 0);
  // docs/tirion-runs.md lists every run, failed ones included; the journal only those behind a merge.
  const runs =
    data.runs.length > 0
      ? data.runs.length
      : data.journal.reduce((sum, e) => sum + (e.tirion?.runs ?? 0), 0);
  const findings = data.journal.reduce(
    (sum, e) =>
      sum +
      e.findings.filter((f) => !/^SonarQube$/.test(f.source) || !/Gate passed/.test(f.finding))
        .length,
    0,
  );
  const fixed = data.journal.reduce(
    (sum, e) => sum + e.findings.filter((f) => /^Fixed|^Replaced|^Removed/.test(f.result)).length,
    0,
  );
  const gateFailed = data.journal.filter((e) => e.gateFailed).length;
  return { prs, minCov, usd, runs, findings, fixed, gateFailed };
}
