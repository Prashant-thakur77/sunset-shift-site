import { describe, expect, it } from "vitest";
import { esc, prose } from "./svg.ts";

describe("prose", () => {
  it("sets backtick spans as code and escapes the rest", () => {
    expect(prose("match on `groupId:artifactId` <b>")).toBe(
      "match on <code>groupId:artifactId</code> &lt;b&gt;",
    );
  });

  it("escapes markup inside a code span", () => {
    expect(prose("`<script>`")).toBe("<code>&lt;script&gt;</code>");
  });

  it("leaves a lone backtick as text", () => {
    expect(prose("a ` b")).toBe(esc("a ` b"));
  });
});
