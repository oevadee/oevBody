import { ringRotations } from '../ring';

describe('ringRotations', () => {
  it('fills the right half first, then the left', () => {
    expect(ringRotations(0)).toEqual({ right: 0, left: 0 });
    expect(ringRotations(0.25)).toEqual({ right: 90, left: 0 });
    expect(ringRotations(0.5)).toEqual({ right: 180, left: 0 });
    expect(ringRotations(0.75)).toEqual({ right: 180, left: 90 });
    expect(ringRotations(1)).toEqual({ right: 180, left: 180 });
  });

  it('clamps bad and out-of-range values', () => {
    expect(ringRotations(-1)).toEqual({ right: 0, left: 0 });
    expect(ringRotations(3)).toEqual({ right: 180, left: 180 });
    expect(ringRotations(Number.NaN)).toEqual({ right: 0, left: 0 });
  });
});
