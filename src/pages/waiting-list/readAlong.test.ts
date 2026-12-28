import { describe, expect, it } from "vitest";
import timing from "./wordStarts.json";
import { episodes } from "./episodes";
import { indexedTranscript, spokenWord } from "./readAlong";

describe("synchronised transcripts", () => {
  it("covers every episode and stays within the recording", () => {
    expect(timing.length).toBe(episodes.length);
    for (const [index, item] of timing.entries()) {
      expect(item.starts.length).toBeGreaterThan(400);
      expect(item.starts[0]).toBeLessThan(300);
      expect(item.starts.every((n, i) => i === 0 || n >= item.starts[i - 1])).toBe(true);
      const gap = episodes[index].duration - item.starts[item.starts.length - 1] / 100;
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(6);
    }
  });
  it("follows audio time including rewind, seeking and repeated starts", () => {
    const times = [50, 115, 233, 233, 350];
    expect([0, 0.5, 1.14, 1.15, 2.33, 25, 1.28, 0].map((t) => spokenWord(times, t))).toEqual([
      -1, 0, 0, 1, 3, 4, 1, -1,
    ]);
  });
  it("preserves paragraphs and disables highlighting after a script change", () => {
    const first = indexedTranscript("One\r\n\r\nTwo three.", { fingerprint: 0, starts: [1, 2, 3] });
    expect(first.paragraphs).toEqual([["One"], ["Two", "three."]]);
    expect(first.starts).toBeNull();
  });
});
