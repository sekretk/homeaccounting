// In-memory limiter for password attempts. Good enough for a single replica;
// resets on restart. Keyed by email so a guesser can't target one account.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, number[]>();

const recent = (key: string) =>
  (failures.get(key) ?? []).filter((t) => Date.now() - t < WINDOW_MS);

export const isLocked = (key: string) => recent(key).length >= MAX_FAILURES;

export function recordFailure(key: string) {
  failures.set(key, [...recent(key), Date.now()]);
}

export const clearFailures = (key: string) => failures.delete(key);
