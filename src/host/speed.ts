/** Scrolling speeds, in pixels per second. */

const STICK_SPEED = 1400;
const TRIGGER_REST = 0.06;
const TRIGGER_CREEP = 30;
const TRIGGER_FULL = 1800;
/** Held all the way for a while, a trigger speeds up further, for very long pages. */
const TRIGGER_BOOST = { after: 1.2, over: 0.6, to: 3200 };

/** Squared, so the first half of the travel is for reading and the second for getting somewhere. */
export function stickSpeed(tilt: number): number {
  return Math.sign(tilt) * tilt ** 2 * STICK_SPEED;
}

export function triggerSpeed(pull: number, fullFor: number): number {
  if (pull <= TRIGGER_REST) {
    return 0;
  }
  const travel = (pull - TRIGGER_REST) / (1 - TRIGGER_REST);
  const speed = TRIGGER_CREEP + (TRIGGER_FULL - TRIGGER_CREEP) * travel ** 2;
  const boost = Math.min(1, Math.max(0, (fullFor - TRIGGER_BOOST.after) / TRIGGER_BOOST.over));
  return pull > 0.95 ? speed + (TRIGGER_BOOST.to - TRIGGER_FULL) * boost : speed;
}
