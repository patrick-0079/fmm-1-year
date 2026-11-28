/** Radius multiplier for light cast on open ground. */
export const outdoorLightReach = 1.3;

/** Squared optical depth. Both the slope and curvature go to zero at the rim. */
export function lightEnergyAt(unitDistanceSquared: number) {
  if (unitDistanceSquared >= 1) return 0;
  const inside = 1 - Math.max(0, unitDistanceSquared);
  const skirt = inside * inside * inside;
  const depth = 2 * skirt * (.65 + .35 * skirt * skirt);
  return depth * depth;
}

export function lightExposure(energy: number) {
  return 1 - Math.exp(-Math.sqrt(energy));
}
