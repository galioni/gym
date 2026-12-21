/** Whole seconds left until `endsAt`, rounded up, never below zero. Derived from a timestamp so sleep or throttling cannot drift it. */
export function remainingSeconds(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

export function extend(endsAt: number, seconds: number): number {
  return endsAt + seconds * 1000;
}
