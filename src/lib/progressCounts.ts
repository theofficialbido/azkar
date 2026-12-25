/** Map of thikrId -> number of taps done. */
export type Counts = Record<string, number>;

/** Stored counter progress; anything that is not a map of whole counts is dropped. Never throws. */
export function parseCounts(raw: string | null): Counts {
  const out: Counts = {};
  try {
    const value: unknown = JSON.parse(raw ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
    for (const [id, n] of Object.entries(value)) {
      if (typeof n === 'number' && Number.isInteger(n) && n > 0) out[id] = n;
    }
  } catch {
    // Unreadable progress starts over.
  }
  return out;
}
