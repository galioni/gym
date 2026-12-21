export const REST_STORAGE_KEY = "dg-rest-seconds";
export const DEFAULT_REST_SECONDS = 90;
export const MIN_REST_SECONDS = 15;
export const MAX_REST_SECONDS = 600;

const clampRest = (value: number) => Math.min(MAX_REST_SECONDS, Math.max(MIN_REST_SECONDS, Math.round(value)));

/** Device preference for the rest between sets; missing or unreadable means the default. */
export function getRestSeconds(): number {
  try {
    const stored = localStorage.getItem(REST_STORAGE_KEY);
    const value = stored === null ? Number.NaN : Number(stored);
    return Number.isFinite(value) ? clampRest(value) : DEFAULT_REST_SECONDS;
  } catch {
    return DEFAULT_REST_SECONDS;
  }
}

export function setRestSeconds(value: number): void {
  try {
    localStorage.setItem(REST_STORAGE_KEY, String(clampRest(value)));
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for this session only.
  }
}
