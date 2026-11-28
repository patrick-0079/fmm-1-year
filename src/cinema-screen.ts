import { gardenScreen, gardenScreenCorners } from "./cinema-config";

/** Project the 4:3 picture onto the tilted parallelogram in the map artwork. */
export function drawGardenScreen(
  c: CanvasRenderingContext2D,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const [tl, tr, br, bl] = gardenScreenCorners;
  const { w, h } = gardenScreen;
  c.save();
  c.beginPath();
  c.moveTo(tl.x, tl.y);
  for (const p of [tr, br, bl]) c.lineTo(p.x, p.y);
  c.closePath();
  c.clip();
  c.transform((tr.x - tl.x) / w, (tr.y - tl.y) / w, (bl.x - tl.x) / h, (bl.y - tl.y) / h, tl.x, tl.y);
  draw(c);
  c.restore();
}
