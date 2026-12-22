import type { Migration, Punch } from "../src/data/model.ts";

/** One event of a night, as far as the time card reads it. */
interface Ev {
  ts: string;
  kind: string;
  repo: string;
  module: string;
  data: Record<string, unknown>;
}

const num = (v: unknown): number | null => (typeof v === "number" ? v : null);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

function read(jsonl: string): Ev[] {
  const out: Ev[] = [];
  for (const line of jsonl.split("\n")) {
    if (line.trim() === "") continue;
    try {
      const e = JSON.parse(line) as Record<string, unknown>;
      if (typeof e.ts !== "string" || typeof e.kind !== "string") continue;
      out.push({
        ts: e.ts,
        kind: e.kind,
        repo: text(e.repo),
        module: text(e.module),
        data:
          typeof e.data === "object" && e.data !== null ? (e.data as Record<string, unknown>) : {},
      });
    } catch {
      // a torn last line of a live night
    }
  }
  return out;
}

const REFUSED: Record<string, string> = {
  build_failed: "the build or a test fails",
  test_count_dropped: "fewer tests ran than before",
  test_method_removed: "a test is missing",
  test_file_changed: "a frozen test was changed",
  golden_output_changed: "the code answers differently",
  package_failed: "it can no longer be packaged",
};

/** `Bug: Spring Boot parent downgraded` without the verdict line that comes with it. */
function finding(data: Record<string, unknown>): string {
  const list = Array.isArray(data.findings)
    ? data.findings.filter((f) => typeof f === "string")
    : [];
  const real = list.filter((f) => !f.startsWith("verdict:"));
  return (real[0] ?? list[0] ?? "").replace(/^\w[\w ]*: /, "");
}

/** The Challenger's checks of one attempt in one sentence. */
function checks(evs: readonly Ev[]): string {
  const parts: string[] = [];
  for (const e of evs) {
    if (e.kind !== "check_finished" || e.data.status !== "passed") continue;
    const detail = text(e.data.detail);
    const calls = /^(\d+) calls of (\d+) entry points/.exec(detail);
    const inputs = /^(\d+) inputs/.exec(detail);
    if (e.data.check === "frozen_oracle") parts.push("every original test passes");
    else if (calls !== null)
      parts.push(
        `${plural(Number(calls[1]), "recorded call")} ${calls[1] === "1" ? "answers" : "answer"} as before`,
      );
    else if (inputs !== null)
      parts.push(
        `${plural(Number(inputs[1]), "random input")} ${inputs[1] === "1" ? "gives" : "give"} the same result`,
      );
    else if (e.data.check === "pit" && /^killed [1-9]/.test(detail))
      parts.push("the tests catch as many planted bugs as before");
  }
  return parts.join(", ");
}

/** The punches of one module's way to main, from the first step of the run that led there. */
function punches(evs: readonly Ev[]): Punch[] {
  const out: Punch[] = [];
  const add = (e: Ev, station: string, line: string, tone: Punch["tone"], since: string | null) =>
    out.push({
      at: e.ts,
      station,
      line,
      tone,
      seconds:
        since === null
          ? null
          : Math.max(0, Math.round((Date.parse(e.ts) - Date.parse(since)) / 1000)),
    });
  let stepAt: string | null = null;
  let pushedAt: string | null = null;
  let askedAt: string | null = null;
  let tirion: { at: string; usd: number; goes: number } | null = null;
  let challenge: Ev[] = [];
  let recipe: { files: number } | null = null;
  const flushTirion = (e: Ev) => {
    if (tirion === null) return;
    const goes = tirion.goes > 1 ? `, in ${tirion.goes} goes of one session` : "";
    add(
      e,
      "Tirion",
      `fixes what the recipe left${goes}, for $${tirion.usd.toFixed(2)}`,
      "live",
      tirion.at,
    );
    tirion = null;
  };
  for (const e of evs) {
    const d = e.data;
    if (e.kind === "characterize_started") stepAt = e.ts;
    else if (e.kind === "characterize_done")
      add(e, "Tests", "its tests and today's behaviour are frozen", "live", stepAt);
    else if (e.kind === "codemod_started") stepAt = e.ts;
    else if (e.kind === "codemod_patch")
      recipe = { files: Array.isArray(d.changedFiles) ? d.changedFiles.length : 0 };
    else if (e.kind === "residue") {
      const left: string[] = [];
      const failing = num(d.failingTests) ?? 0;
      const errors = num(d.compileErrors) ?? 0;
      if (errors > 0) left.push(plural(errors, "compile error"));
      if (failing > 0) left.push(plural(failing, "failing test"));
      const files = recipe === null ? "" : `changes ${plural(recipe.files, "file")} `;
      const rest = left.length === 0 ? "and the build passes" : `and leaves ${left.join(" and ")}`;
      add(e, "Recipe", `${files}${rest}`, left.length === 0 ? "merged" : "parked", stepAt);
    } else if (e.kind === "tirion.started") {
      tirion ??= { at: e.ts, usd: 0, goes: 0 };
      tirion.goes += 1;
    } else if (e.kind === "tirion.settled" && tirion !== null) tirion.usd += num(d.usd) ?? 0;
    else if (e.kind === "challenge_started") {
      flushTirion(e);
      challenge = [];
      stepAt = e.ts;
    } else if (e.kind === "check_finished") challenge.push(e);
    else if (e.kind === "challenge_refused") {
      const why = (Array.isArray(d.reasons) ? d.reasons : []).map(
        (r) => REFUSED[text(r)] ?? text(r),
      );
      add(e, "Challenger", `says no: ${why.join(", ")}`, "refused", stepAt);
    } else if (e.kind === "module_passed" || e.kind === "module_codemod_only")
      add(e, "Challenger", checks(challenge) || "accepts the patch", "merged", stepAt);
    else if (e.kind === "gatekeeper.pull_request") {
      pushedAt = e.ts;
      add(e, "Pull request", `opens as #${String(num(d.prNumber) ?? "")}`, "live", null);
    } else if (e.kind === "gatekeeper.gitar.passed")
      add(e, "Gitar", `reads it: ${text(d.verdict) || "approved"}`, "merged", pushedAt);
    else if (e.kind === "gatekeeper.sonar.passed")
      add(e, "SonarQube", "passes the gate on new code", "merged", pushedAt);
    else if (e.kind === "triage_decision" && text(d.rule) === "gate_findings")
      add(e, "Sent back", finding(d), "refused", pushedAt);
    else if (e.kind === "release_gate.check_passed")
      add(e, "Release gate", "the tests pass once more on that exact commit", "merged", null);
    else if (e.kind === "approval_requested") {
      askedAt = e.ts;
      add(e, "Approval", "asks for a yes from outside the crew", "parked", null);
    } else if (e.kind === "controller.approval_seen" && d.decision === "approved")
      add(e, "Approval", "the yes arrives", "merged", askedAt);
    else if (e.kind === "merged_by_person")
      add(e, "Approval", "merged on GitHub, outside the crew", "merged", askedAt);
    else if (e.kind === "module_merged") add(e, "Main", "merged", "merged", null);
  }
  // After a yes the gates are read again at the same commit: the card keeps their first punch.
  const yes = out.findIndex((p) => p.line === "the yes arrives");
  return yes === -1
    ? out
    : [...out.slice(0, yes + 1), ...out.slice(yes + 1).filter((p) => p.station === "Main")];
}

/** The merged module of a night with the fullest way to main: refusals and Tirion's work included. */
export function parseMigration(epoch: string, jsonl: string): Migration | null {
  const byModule = new Map<string, Ev[]>();
  for (const e of read(jsonl)) {
    if (e.repo === "" || e.module === "") continue;
    const key = `${e.repo}\n${e.module}`;
    const list = byModule.get(key);
    if (list === undefined) byModule.set(key, [e]);
    else list.push(e);
  }
  let best: Migration | null = null;
  let bestScore = -1;
  for (const evs of byModule.values()) {
    const merged = evs.findLast((e) => e.kind === "module_merged");
    const first = evs[0];
    if (merged === undefined || first === undefined) continue;
    // Runs that came before the one that reached main belong to another story.
    const until = evs.slice(0, evs.indexOf(merged) + 1);
    const start = until.findLastIndex((e) => e.kind === "characterize_started");
    if (start === -1) continue;
    const card = punches(until.slice(start));
    const opened = card.find((p) => p.station === "Pull request");
    if (opened === undefined) continue;
    const usd = until
      .slice(start)
      .reduce((sum, e) => sum + (e.kind === "tirion.settled" ? (num(e.data.usd) ?? 0) : 0), 0);
    const score =
      Math.min(card.length, 12) +
      (card.some((p) => p.station === "Tirion") ? 6 : 0) +
      (card.some((p) => p.tone === "refused") ? 4 : 0) -
      (card.length > 14 ? 8 : 0);
    if (score <= bestScore) continue;
    bestScore = score;
    best = {
      epoch,
      repo: first.repo,
      module: first.module,
      pullRequest: Number(/#(\d+)/.exec(opened.line)?.[1] ?? 0),
      usd,
      punches: card,
    };
  }
  return best;
}
