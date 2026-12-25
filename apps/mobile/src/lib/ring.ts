/**
 * Rotations for a progress ring drawn from two clipped half rings (no SVG needed).
 * Each half ring starts hidden behind its clip; turning it by up to 180° reveals that half.
 * Returns degrees for the right half (0–50 %) and the left half (50–100 %).
 */
export function ringRotations(ratio: number): { right: number; left: number } {
  const p = Number.isFinite(ratio) ? Math.min(Math.max(ratio, 0), 1) : 0;
  return { right: Math.min(p, 0.5) * 360, left: Math.max(p - 0.5, 0) * 360 };
}
