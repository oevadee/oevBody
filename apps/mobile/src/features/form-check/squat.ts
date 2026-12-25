import type { Joint, Pose } from '../../../modules/pose-camera/src/PoseCamera.types';

/**
 * Squat rep counter and form cues from 2D body pose.
 *
 * Depth is measured as how far the hip sits above the knee, in shin lengths:
 * r = (knee.y − hip.y) / (ankle.y − knee.y). Standing is about 1, parallel is
 * about 0, below parallel is negative. This works from the side and from the
 * front, unlike a 2D knee angle, which collapses when the thigh points at the camera.
 */

export type Fault = 'depth' | 'chest' | 'knees';

export const FAULT_CUES: Record<Fault, string> = {
  depth: 'Go deeper',
  chest: 'Keep your chest up',
  knees: 'Push your knees out',
};

export interface RepResult {
  /** Lowest hip height reached, in shin lengths above the knee. */
  depth: number;
  /** Largest torso lean from vertical, degrees. */
  lean: number;
  faults: Fault[];
}

export interface SquatState {
  phase: 'up' | 'down';
  reps: number;
  goodReps: number;
  /** Smoothed hip height; null until the body is in view. */
  r: number | null;
  /** Standing hip height, learned while up. */
  standing: number | null;
  minR: number;
  maxLean: number;
  minKneeRatio: number;
  missingFrames: number;
  lastRep: RepResult | null;
}

export type SquatEvent = { type: 'rep'; rep: RepResult; count: number } | { type: 'lost' } | { type: 'found' };

export const INITIAL_SQUAT: SquatState = {
  phase: 'up',
  reps: 0,
  goodReps: 0,
  r: null,
  standing: null,
  minR: Infinity,
  maxLean: 0,
  minKneeRatio: Infinity,
  missingFrames: 0,
  lastRep: null,
};

const MIN_CONF = 0.3;
/** Smoothing for r: higher follows faster, lower is steadier. */
const ALPHA = 0.5;
/** Start of a rep: hip dropped below this share of standing height. */
const DOWN_AT = 0.7;
/** End of a rep: hip back above this share of standing height. */
const UP_AT = 0.85;
/** Hip no higher than this many shin lengths above the knee counts as deep enough (about parallel). */
export const DEPTH_OK = 0.15;
/** Torso lean past this, in degrees from vertical, is too much. */
export const LEAN_MAX = 55;
/** Front view: knees closer together than this share of ankle width means they cave in. */
export const KNEE_RATIO_MIN = 0.8;
/** About one second at 15 updates a second. */
const LOST_AFTER = 15;

function ok(j: Joint | undefined): j is Joint {
  return j != null && j.c >= MIN_CONF;
}

function mid(a: Joint, b: Joint): Joint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, c: Math.min(a.c, b.c) };
}

/** Hip height per side that is fully visible, averaged. */
export function hipHeight(pose: Pose): number | null {
  const sides = [
    [pose.leftHip, pose.leftKnee, pose.leftAnkle],
    [pose.rightHip, pose.rightKnee, pose.rightAnkle],
  ];
  const rs: number[] = [];
  for (const [hip, knee, ankle] of sides) {
    if (!ok(hip) || !ok(knee) || !ok(ankle)) continue;
    const shin = ankle.y - knee.y;
    if (shin <= 0.02) continue; // shin not vertical enough to measure against
    rs.push((knee.y - hip.y) / shin);
  }
  if (rs.length === 0) return null;
  return rs.reduce((a, b) => a + b, 0) / rs.length;
}

/** Torso angle from vertical in degrees, using shoulder and hip midpoints (or one side). */
export function torsoLean(pose: Pose): number | null {
  const shoulder =
    ok(pose.leftShoulder) && ok(pose.rightShoulder) ? mid(pose.leftShoulder, pose.rightShoulder) : ok(pose.leftShoulder) ? pose.leftShoulder : ok(pose.rightShoulder) ? pose.rightShoulder : null;
  const hip = ok(pose.leftHip) && ok(pose.rightHip) ? mid(pose.leftHip, pose.rightHip) : ok(pose.leftHip) ? pose.leftHip : ok(pose.rightHip) ? pose.rightHip : null;
  if (!shoulder || !hip) return null;
  const dx = Math.abs(shoulder.x - hip.x);
  const dy = hip.y - shoulder.y;
  if (dy <= 0) return 90;
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

/**
 * Front view only: knee width / ankle width. Null from the side (hips narrow
 * relative to the torso), where knees overlap and the ratio means nothing.
 */
export function kneeRatio(pose: Pose): number | null {
  const { leftHip, rightHip, leftShoulder, rightShoulder, leftKnee, rightKnee, leftAnkle, rightAnkle } = pose;
  if (!ok(leftHip) || !ok(rightHip) || !ok(leftKnee) || !ok(rightKnee) || !ok(leftAnkle) || !ok(rightAnkle)) return null;
  if (!ok(leftShoulder) || !ok(rightShoulder)) return null;
  const hipWidth = Math.abs(leftHip.x - rightHip.x);
  const torso = mid(leftHip, rightHip).y - mid(leftShoulder, rightShoulder).y;
  // Facing the camera, hips are about 0.6 torso lengths wide; from the side they overlap.
  if (torso <= 0 || hipWidth < 0.35 * torso) return null;
  const ankleWidth = Math.abs(leftAnkle.x - rightAnkle.x);
  if (ankleWidth < 0.02) return null;
  return Math.abs(leftKnee.x - rightKnee.x) / ankleWidth;
}

export function faultsOf(rep: { depth: number; lean: number; kneeRatio: number }): Fault[] {
  const out: Fault[] = [];
  if (rep.depth > DEPTH_OK) out.push('depth');
  if (rep.lean > LEAN_MAX) out.push('chest');
  if (rep.kneeRatio < KNEE_RATIO_MIN) out.push('knees');
  return out;
}

/** Advance the counter by one pose frame. */
export function stepSquat(s: SquatState, pose: Pose): { state: SquatState; event?: SquatEvent } {
  const raw = hipHeight(pose);
  if (raw == null) {
    const missingFrames = s.missingFrames + 1;
    return { state: { ...s, missingFrames }, event: missingFrames === LOST_AFTER ? { type: 'lost' } : undefined };
  }
  const found: SquatEvent | undefined = s.missingFrames >= LOST_AFTER ? { type: 'found' } : undefined;
  const r = s.r == null ? raw : s.r + ALPHA * (raw - s.r);
  const next: SquatState = { ...s, r, missingFrames: 0 };

  if (s.phase === 'up') {
    // Learn standing height while up; keep the tallest recent value.
    next.standing = s.standing == null ? r : Math.max(r, s.standing * 0.98);
    if (next.standing > 0.3 && r < next.standing * DOWN_AT) {
      next.phase = 'down';
      next.minR = r;
      next.maxLean = torsoLean(pose) ?? 0;
      next.minKneeRatio = kneeRatio(pose) ?? Infinity;
    }
    return { state: next, event: found };
  }

  // Down: track the worst values of this rep.
  next.minR = Math.min(s.minR, r);
  next.maxLean = Math.max(s.maxLean, torsoLean(pose) ?? 0);
  // Knee cave matters near the bottom, where it does damage.
  const kr = kneeRatio(pose);
  if (kr != null && r < (s.standing ?? 1) * 0.5) next.minKneeRatio = Math.min(s.minKneeRatio, kr);

  if (s.standing != null && r > s.standing * UP_AT) {
    const rep: RepResult = { depth: next.minR, lean: Math.round(next.maxLean), faults: [] };
    rep.faults = faultsOf({ depth: rep.depth, lean: rep.lean, kneeRatio: next.minKneeRatio });
    const reps = s.reps + 1;
    return {
      state: { ...next, phase: 'up', reps, goodReps: s.goodReps + (rep.faults.length === 0 ? 1 : 0), lastRep: rep },
      event: { type: 'rep', rep, count: reps },
    };
  }
  return { state: next, event: found };
}

/** What to say after a rep: the count, then the first thing to fix. */
export function repCue(count: number, rep: RepResult): string {
  return rep.faults.length === 0 ? `${count}` : `${count}. ${FAULT_CUES[rep.faults[0]]}`;
}
