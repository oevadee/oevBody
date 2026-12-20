/** Exercises the camera form check understands. Only squats for now. */
const SQUAT = /squat|przysiad/i;

export function supportsFormCheck(exercise: string): boolean {
  return SQUAT.test(exercise) && !/split|bulgarian|jump|pistol|hack|sissy/i.test(exercise);
}
