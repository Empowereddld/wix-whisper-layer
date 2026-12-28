export type WordMap = { fingerprint: number; starts: number[] };

// Detect an edited or replaced script before using the recording's timing data.
// Keep the actual transcript behind the same purchase check as the recording.
export function indexedTranscript(text: string, timing: WordMap | undefined) {
  const paragraphs = text
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((block) => block.trim().split(/\s+/));
  const words = paragraphs.flat();
  const normalized = words.join(" ");
  let fingerprint = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    fingerprint = Math.imul(fingerprint ^ normalized.charCodeAt(i), 16777619) >>> 0;
  }
  const starts =
    timing && timing.starts.length === words.length && timing.fingerprint === fingerprint
      ? timing.starts
      : null;
  return { paragraphs, starts };
}

// Binary search also handles jumps back, replay, changing speed and resuming.
export function spokenWord(starts: readonly number[], seconds: number) {
  let low = 0,
    high = starts.length;
  const position = Math.floor(seconds * 100 + 0.001);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (starts[mid] <= position) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}
