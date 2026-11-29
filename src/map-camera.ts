import type { Point } from "./core.ts";

export function mapCamera(map: { width: number; height: number }, target: Point, actorScale: number, magnification = 1) {
  // The same pose should occupy the same part of the 600 × 400 view on every map.
  const zoom = magnification / actorScale;
  const w = 600 / zoom, h = 400 / zoom;
  return {
    zoom,
    x: Math.max(0, Math.min(map.width - w, Math.round(target.x - w / 2))),
    y: Math.max(0, Math.min(map.height - h, Math.round(target.y - h / 2))),
  };
}
