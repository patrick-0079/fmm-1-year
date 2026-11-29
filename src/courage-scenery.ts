import type { Point, Rect } from "./core";
import type { DepthLayer } from "./world";

// Source pixels in the 1536 × 1024 painting project directly into the 1440 × 960 world.
// Each transparent cutout preserves the open sky between branches and the gaps in rails.
const scale = 15 / 16;
type AtlasEntry = readonly [name: string, sx: number, sy: number, w: number, h: number, x: number, y: number, feet: number];
const entries: readonly AtlasEntry[] = [
  ["ancient-tree", 2, 2, 728, 499, 195, 151, 553],
  ["apple-tree", 733, 2, 220, 173, 1268, 283, 451],
  ["bench", 956, 2, 107, 67, 1226, 709, 773],
  ["bridge-back", 2, 504, 181, 29, 886, 527, 552],
  ["bridge-front", 186, 504, 186, 41, 883, 579, 615],
  ["theatre", 375, 504, 130, 103, 750, 79, 178],
  ["bird-perch", 508, 504, 73, 92, 178, 130, 219],
  ["stump", 584, 504, 42, 29, 131, 198, 224],
  ["sluice", 629, 504, 74, 104, 979, 297, 354],
  ["rolling-track", 706, 504, 197, 96, 1256, 500, 587],
  ["hollyhock-bed", 906, 504, 147, 200, 67, 612, 810],
  ["gardener-bed", 1056, 504, 120, 71, 431, 809, 876],
  ["nw-tree", 2, 707, 354, 218, 0, 0, 211],
  ["north-tree", 359, 707, 164, 117, 619, 0, 115],
  ["goal-fence-left", 526, 707, 103, 78, 1087, 125, 198],
  ["goal-fence-right", 632, 707, 93, 87, 1230, 115, 198],
  ["brook-irises", 728, 707, 158, 89, 1007, 234, 320],
  ["midstream-irises", 889, 707, 124, 75, 973, 382, 455],
  ["north-blossom", 1016, 707, 111, 107, 997, 45, 156],
  ["east-blossoms", 2, 928, 184, 166, 1352, 634, 772],
  ["bank-daisy", 189, 928, 108, 85, 800, 614, 688],
  ["west-rim", 300, 928, 81, 113, 0, 544, 637],
  ["south-blue-bank", 384, 928, 215, 199, 0, 726, 898],
  ["gate-west-bed", 2, 1130, 616, 132, 23, 854, 978],
  ["gate-east-bed", 2, 1265, 734, 185, 802, 798, 975],
  ["east-apple-flower", 739, 1265, 97, 75, 1439, 425, 498],
  ["nurse-grove", 839, 1265, 264, 99, 1272, 178, 257],
  ["fruit-0", 2, 1453, 226, 127, 1269, 282, 451],
  ["fruit-1", 231, 1453, 226, 127, 1269, 282, 451],
  ["fruit-2", 460, 1453, 226, 127, 1269, 282, 451],
  ["courage-flower", 689, 1453, 64, 51, 1172, 92, 145],
];

function makeStamp([name, sx, sy, w, h, nativeX, nativeY, feet]: AtlasEntry) {
  const x = nativeX * scale, y = nativeY * scale;
  return { name, frame: [sx, sy, w, h, x, y] as const,
    rect: { x, y, w: w * scale, h: h * scale }, depth: feet * scale };
}

const painting = entries.map(makeStamp);
const stamps = painting.filter(stamp => !stamp.name.startsWith("fruit-"));
const fruit = painting.filter(stamp => stamp.name.startsWith("fruit-"));
const canopyMasks = new WeakMap<HTMLImageElement, Uint8ClampedArray>();
const ancientTree = stamps[0];

// The front of the circular bed curves towards the viewer beyond the trunk.
// Narrow strips keep the opposite sides of that curve at their own depth.
const planterEdge = [[212, 543], [225, 569], [247, 590], [285, 613],
  [345, 634], [423, 646], [489, 650], [550, 642], [619, 628],
  [682, 609], [729, 585], [751, 553]] as const;
const frontPlanting = planterEdge.slice(1).map(([end, endY], i) => {
  const [start, startY] = planterEdge[i];
  const maxY = Math.max(startY, endY);
  return makeStamp(["planter-edge", 2 + start - 195, 2 + 512 - 151,
    end - start, maxY - 512, start, 512, (startY + endY) / 2]);
});

function canopyCoversFace(atlas: HTMLImageElement, player: Point) {
  const { frame: [sx, sy, w, h, x, y] } = ancientTree;
  const faceX = Math.round((player.x - x) / scale), faceY = Math.round((player.y - y - 26) / scale);
  if (player.y >= ancientTree.depth || faceX < 8 || faceX >= w - 8 || faceY < 5 || faceY >= h - 5) return false;
  let pixels = canopyMasks.get(atlas);
  if (!pixels) {
    const buffer = document.createElement("canvas");
    buffer.width = w;
    buffer.height = h;
    const ctx = buffer.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(atlas, sx, sy, w, h, 0, 0, w, h);
    pixels = ctx.getImageData(0, 0, w, h).data;
    canopyMasks.set(atlas, pixels);
  }
  // A few leaves crossing a face stay opaque. Open a sightline inside dense foliage.
  return [0, -7, 7].every(offset => pixels[((faceY * w) + faceX + offset) * 4 + 3] > 170);
}

type Stamp = typeof ancientTree;
function paint(c: CanvasRenderingContext2D, atlas: HTMLImageElement, stamp: Stamp) {
  const [sx, sy, w, h] = stamp.frame;
  const rect = stamp.rect;
  c.drawImage(atlas, sx, sy, w, h, rect.x, rect.y, rect.w, rect.h);
}

const rareBlooms = {
  "prism-lily": makeStamp(["prism-lily", 756, 1453, 69, 55, 1071, 521, 574]),
  "prism-peony": makeStamp(["prism-peony", 828, 1453, 73, 57, 1218, 392, 446]),
};

export function courageRainbowBloom(id: string, atlas: HTMLImageElement | undefined) {
  if (!atlas || (id !== "prism-lily" && id !== "prism-peony")) return;
  const stamp = rareBlooms[id];
  return { y: stamp.depth, draw: (c: CanvasRenderingContext2D) => paint(c, atlas, stamp) };
}

function paintWithSightline(c: CanvasRenderingContext2D, atlas: HTMLImageElement, player: Point) {
  const { rect } = ancientTree;
  const sight = new Path2D();
  sight.ellipse(player.x, player.y - 27, 23, 32, 0, 0, Math.PI * 2);
  const outside = new Path2D(sight);
  outside.rect(rect.x, rect.y, rect.w, rect.h);
  c.save();
  c.clip(outside, "evenodd");
  paint(c, atlas, ancientTree);
  c.restore();
  c.save();
  c.clip(sight);
  c.globalAlpha *= .42;
  paint(c, atlas, ancientTree);
  c.restore();
}

export function courageSceneryLayers(atlas: HTMLImageElement | undefined, view: Rect, player: Point,
  pickedApples: number, seated: boolean): DepthLayer[] {
  if (!atlas?.naturalWidth) return [];
  const visible = [...stamps, ...fruit.slice(pickedApples)];
  // The base already contains this painting. Replay only the segments in
  // front of a passing actor after their feet have crossed the trunk's depth.
  if (player.y >= ancientTree.depth) {
    for (const edge of frontPlanting) {
      if (player.y < edge.depth && Math.abs(player.x - edge.rect.x - edge.rect.w / 2) < edge.rect.w / 2 + 32)
        visible.push(edge);
    }
  }
  const layers: DepthLayer[] = [];
  for (const stamp of visible) {
    const r = stamp.rect;
    if (r.x + r.w < view.x || r.y + r.h < view.y || r.x > view.x + view.w || r.y > view.y + view.h) continue;
    const reveal = stamp === ancientTree && canopyCoversFace(atlas, player);
    layers.push({
      y: seated && stamp.name === "bench" ? player.y - 1 : stamp.depth,
      outline: { image: atlas, frame: stamp.frame, scale: 1 / scale },
      draw: c => reveal ? paintWithSightline(c, atlas, player) : paint(c, atlas, stamp),
    });
  }
  return layers;
}
