import { describe, expect, it } from "vitest";
import { scan } from "../src/engine";
import { TEXT_RULES } from "../src/engine/rules";

const ids = (s: string) => scan(s, { kind: "message" }).findings.map((f) => f.id);

describe("every text rule honours its own examples", () => {
  for (const r of TEXT_RULES) {
    it(r.id, () => {
      expect(r.examples.match.length).toBeGreaterThan(0);
      expect(r.examples.ignore.length).toBeGreaterThan(0);
      for (const m of r.examples.match) expect(ids(m), m).toContain(r.id);
      for (const m of r.examples.ignore) expect(ids(m), m).not.toContain(r.id);
    });
  }
  it("has unique ids", () => expect(new Set(TEXT_RULES.map((r) => r.id)).size).toBe(TEXT_RULES.length));
});
