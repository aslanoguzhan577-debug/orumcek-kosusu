// Shared remaining-time fraction for the retained action clocks.

// g = { max, prev }: the value at switch-on is 100 %; a refill raises max so k never exceeds 1.
// Returns 0 when the timer is off (token hides), else the remaining fraction 0..1.
export function timerFraction(g, t) {
  const on = t > 0;
  if (on && (g.prev <= 0 || t > g.max)) g.max = t;
  g.prev = t;
  return on ? Math.min(1, t / g.max) : 0;
}

