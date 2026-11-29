import { courageActorScale } from "./courage-actors.ts";

// Taller foreground structures that can conceal the whole face of a walking actor.
export const courageSightlineNames: ReadonlySet<string> = new Set([
  "ancient-tree", "nw-tree", "north-tree", "apple-tree",
  "east-apple-daisy", "north-flower-tree", "north-west-pink", "top-east-pink", "nurse-east-white",
  "bench-edge-pink", "bench-left-pink", "bench-right-pink",
  "theatre", "rolling-track", "sluice", "bird-perch", "courage-flower",
]);

export const courageFaceSamples = [-31, -26, -21].flatMap(y =>
  [-9, -4.5, 0, 4.5, 9].map(x => ({ x: x * courageActorScale, y: y * courageActorScale })));

export const courageFaceSampleBounds = {
  left: Math.floor(Math.min(...courageFaceSamples.map(p => p.x))),
  right: Math.ceil(Math.max(...courageFaceSamples.map(p => p.x))),
  top: Math.floor(Math.min(...courageFaceSamples.map(p => p.y))),
  bottom: Math.ceil(Math.max(...courageFaceSamples.map(p => p.y))),
};

const faceCenterY = -27 * courageActorScale;
const radiusX = 27 * courageActorScale, radiusY = 31 * courageActorScale;
export const courageFaceBrushBounds = {
  halfWidth: Math.ceil(radiusX),
  top: Math.floor(faceCenterY - radiusY),
  bottom: Math.ceil(faceCenterY + radiusY),
};

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// Alpha is the combined foreground coverage, in 0..255, at each world pixel.
export function courageSightlineStrength(feetX: number, feetY: number, readAlpha: (x: number, y: number) => number) {
  let covered = 0;
  for (const sample of courageFaceSamples)
    covered += readAlpha(Math.round(feetX + sample.x), Math.round(feetY + sample.y)) / 255;
  return .86 * smooth((covered / courageFaceSamples.length - .23) / .52);
}

// The face shows through thick foliage. The shoulder edges and feet gradually disappear into it.
export function courageSightlineOpacity(dx: number, dy: number) {
  const radius = Math.hypot(dx / radiusX, (dy - faceCenterY) / radiusY);
  return smooth((1 - radius) / .50);
}
