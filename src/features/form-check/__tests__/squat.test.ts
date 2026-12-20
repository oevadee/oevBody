import type { Pose } from '../../../../modules/pose-camera/src/PoseCamera.types';
import { supportsFormCheck } from '../exercises';
import { hipHeight, INITIAL_SQUAT, kneeRatio, repCue, stepSquat, torsoLean, type SquatEvent, type SquatState } from '../squat';

const c = 0.9;

/**
 * Side-view pose. hip = hip height in shin lengths above the knee
 * (1 standing, 0 parallel); lean = torso degrees from vertical.
 */
function side(hip: number, lean = 20): Pose {
  const ankle = { x: 0.5, y: 0.9, c };
  const knee = { x: 0.55, y: 0.7, c };
  const hipJ = { x: 0.45, y: knee.y - hip * 0.2, c };
  const rad = (lean * Math.PI) / 180;
  const shoulder = { x: hipJ.x + Math.sin(rad) * 0.3, y: hipJ.y - Math.cos(rad) * 0.3, c };
  return { leftAnkle: ankle, leftKnee: knee, leftHip: hipJ, leftShoulder: shoulder };
}

/** Front-view pose with knee width as a share of ankle width. */
function front(hip: number, knees = 1): Pose {
  const ankleHalf = 0.12;
  const kneeHalf = ankleHalf * knees;
  const kneeY = 0.7;
  const hipY = kneeY - hip * 0.2;
  return {
    leftAnkle: { x: 0.5 - ankleHalf, y: 0.9, c },
    rightAnkle: { x: 0.5 + ankleHalf, y: 0.9, c },
    leftKnee: { x: 0.5 - kneeHalf, y: kneeY, c },
    rightKnee: { x: 0.5 + kneeHalf, y: kneeY, c },
    leftHip: { x: 0.42, y: hipY, c },
    rightHip: { x: 0.58, y: hipY, c },
    leftShoulder: { x: 0.4, y: hipY - 0.25, c },
    rightShoulder: { x: 0.6, y: hipY - 0.25, c },
  };
}

function run(poses: Pose[]): { state: SquatState; events: SquatEvent[] } {
  let state = INITIAL_SQUAT;
  const events: SquatEvent[] = [];
  for (const p of poses) {
    const r = stepSquat(state, p);
    state = r.state;
    if (r.event) events.push(r.event);
  }
  return { state, events };
}

/** Standing frames, a smooth descent to `bottom`, and back up. */
function rep(bottom: number, make: (h: number) => Pose = (h) => side(h)): Pose[] {
  const down = [1, 0.9, 0.75, 0.6, 0.45, 0.3, 0.15, 0, -0.1].filter((h) => h > bottom).concat([bottom, bottom]);
  return [...down, ...[...down].reverse(), 1, 1, 1].map(make);
}

describe('measurements', () => {
  it('hip height is 1 standing and 0 at parallel', () => {
    expect(hipHeight(side(1))).toBeCloseTo(1);
    expect(hipHeight(side(0))).toBeCloseTo(0);
  });

  it('ignores joints with low confidence', () => {
    const p = side(1);
    p.leftKnee = { ...p.leftKnee!, c: 0.1 };
    expect(hipHeight(p)).toBeNull();
  });

  it('measures torso lean from vertical', () => {
    expect(torsoLean(side(1, 0))).toBeCloseTo(0);
    expect(torsoLean(side(1, 45))).toBeCloseTo(45);
  });

  it('measures knee width only when facing the camera', () => {
    expect(kneeRatio(front(1, 0.6))).toBeCloseTo(0.6);
    expect(kneeRatio(side(1))).toBeNull();
  });
});

describe('stepSquat', () => {
  it('counts a deep rep as good', () => {
    const { state, events } = run([...rep(-0.1), ...rep(0)]);
    expect(state.reps).toBe(2);
    expect(state.goodReps).toBe(2);
    expect(events.filter((e) => e.type === 'rep')).toHaveLength(2);
  });

  it('flags a shallow rep', () => {
    const { state } = run(rep(0.45));
    expect(state.reps).toBe(1);
    expect(state.goodReps).toBe(0);
    expect(state.lastRep?.faults).toEqual(['depth']);
  });

  it('does not count small bobs', () => {
    const { state } = run([1, 0.9, 0.85, 0.9, 1, 1].map((h) => side(h)));
    expect(state.reps).toBe(0);
  });

  it('flags too much forward lean', () => {
    const { state } = run(rep(0, (h) => side(h, h < 0.5 ? 65 : 20)));
    expect(state.lastRep?.faults).toEqual(['chest']);
  });

  it('flags knees caving in from the front', () => {
    const { state } = run(rep(0, (h) => front(h, h < 0.3 ? 0.6 : 1)));
    expect(state.lastRep?.faults).toEqual(['knees']);
    const good = run(rep(0, (h) => front(h)));
    expect(good.state.lastRep?.faults).toEqual([]);
  });

  it('says when the body leaves the frame and comes back', () => {
    const gone = Array.from({ length: 20 }, () => ({}) as Pose);
    const { events } = run([side(1), ...gone, side(1)]);
    expect(events.map((e) => e.type)).toEqual(['lost', 'found']);
  });
});

describe('repCue', () => {
  it('says the count, then the first fault', () => {
    expect(repCue(3, { depth: 0, lean: 20, faults: [] })).toBe('3');
    expect(repCue(4, { depth: 0.4, lean: 20, faults: ['depth', 'chest'] })).toBe('4. Go deeper');
  });
});

describe('supportsFormCheck', () => {
  it('matches plain squats in English and Polish', () => {
    expect(supportsFormCheck('Back squat')).toBe(true);
    expect(supportsFormCheck('Goblet Squat')).toBe(true);
    expect(supportsFormCheck('Przysiady')).toBe(true);
    expect(supportsFormCheck('Bulgarian split squat')).toBe(false);
    expect(supportsFormCheck('Bench press')).toBe(false);
  });
});
