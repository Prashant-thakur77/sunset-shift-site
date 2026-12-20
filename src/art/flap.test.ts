import { describe, expect, it } from "vitest";
import { flapFrame } from "./flap.ts";

describe("flapFrame", () => {
  it("shows no letter or digit before the last step, then the real character", () => {
    for (let seed = 0; seed < 50; seed++) {
      for (let n = 1; n < 12; n++) expect(flapFrame("N", n, 12, seed)).not.toMatch(/[A-Z0-9]/);
      expect(flapFrame("N", 12, 12, seed)).toBe("N");
    }
  });
});
