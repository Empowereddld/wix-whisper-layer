import { describe, expect, it } from "vitest";
import { FOUNDING_ELITE_CAP, TIER_THRESHOLDS } from "./waitlist-constants";

describe("owner-confirmed May campaign terms", () => {
  it("unlocks Tier 6 at 500 points", () => {
    expect(TIER_THRESHOLDS[5]).toBe(500);
  });

  it("limits the physical book reward to the first 20 qualifiers", () => {
    expect(FOUNDING_ELITE_CAP).toBe(20);
  });
});