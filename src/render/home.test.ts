import { describe, expect, it } from "vitest";
import { faqJsonLd } from "./home";

describe("faqJsonLd", () => {
  it("is valid JSON with the tool and every question", () => {
    const raw = faqJsonLd();
    expect(raw).not.toContain("<");
    const doc = JSON.parse(raw) as {
      "@graph": { "@type": string; mainEntity?: { name: string }[] }[];
    };
    const types = doc["@graph"].map((n) => n["@type"]);
    expect(types).toEqual(["SoftwareSourceCode", "FAQPage"]);
    const faq = doc["@graph"][1]?.mainEntity ?? [];
    expect(faq.length).toBe(6);
    expect(faq[0]?.name).toBe("Can it edit my tests to make them pass?");
  });
});
