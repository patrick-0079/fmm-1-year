import type { Point, Rect } from "./core";
import type { DepthLayer } from "./world";
import { courageFaceBrushBounds, courageFaceSampleBounds, courageSightlineNames, courageSightlineOpacity, courageSightlineStrength } from "./courage-sightline";
import { courageActorBounds, courageActorScale } from "./courage-actors";
import { courageRareBloomBounds } from "./courage-layout";
import { courageBloomFrames, couragePlantingFrames, couragePropFrames, type AtlasEntry } from "./courage-planting-frames";

// Source pixels in the 1536 × 1024 painting project directly into the 1440 × 960 world.
// Each transparent cutout preserves the open sky between branches and the gaps in rails.
const scale = 15 / 16;
function makeStamp([name, sx, sy, w, h, nativeX, nativeY, feet, profile]: AtlasEntry) {
  const x = nativeX * scale, y = nativeY * scale;
  return { name, frame: [sx, sy, w, h, x, y] as const,
    rect: { x, y, w: w * scale, h: h * scale }, depth: feet * scale, profile };
}

const painting = [...couragePropFrames, ...couragePlantingFrames].map(makeStamp);
const stamps = painting.filter(stamp => !stamp.name.startsWith("fruit-"));
const fruit = painting.filter(stamp => stamp.name.startsWith("fruit-"));
const ancientTree = stamps[0];

// Ground contact follows the near edge of the ancient tree's circular bed.
const planterEdge = [[212, 543], [225, 569], [247, 590], [285, 613],
  [345, 634], [423, 646], [489, 650], [550, 642], [619, 628],
  [682, 609], [729, 585], [751, 553]] as const;

function contactDepth(stamp: Stamp, worldX: number) {
  const profile = stamp === ancientTree ? planterEdge : stamp.profile;
  if (!profile?.length) return stamp.depth;
  const x = worldX / scale;
  let y = profile[0][1];
  for (let i = 1; i < profile.length && x > profile[i - 1][0]; i++) {
    const [left, near] = profile[i - 1];
    const [right, far] = profile[i];
    y = near + (far - near) * Math.min(1, (x - left) / (right - left));
  }
  return stamp === ancientTree ? Math.max(y * scale, stamp.depth) : y * scale;
}

type Stamp = typeof ancientTree;
function paint(c: CanvasRenderingContext2D, atlas: HTMLImageElement, stamp: Stamp) {
  const [sx, sy, w, h] = stamp.frame;
  const rect = stamp.rect;
  c.drawImage(atlas, sx, sy, w, h, rect.x, rect.y, rect.w, rect.h);
}

const rollingTrack = stamps.find(stamp => stamp.name === "rolling-track")!;
export function courageRollingTrackDepth(worldX: number) {
  return contactDepth(rollingTrack, worldX);
}
export function paintCourageRollingTrack(c: CanvasRenderingContext2D, atlas: HTMLImageElement) {
  paint(c, atlas, rollingTrack);
}

export function courageRainbowBloom(id: string, atlas: HTMLImageElement | undefined) {
  if (!atlas?.naturalWidth || (id !== "prism-lily" && id !== "prism-peony")) return;
  const [, sx, sy, w, h] = courageBloomFrames[id];
  const bounds = courageRareBloomBounds[id];
  return {bounds, draw(c: CanvasRenderingContext2D) {
    c.drawImage(atlas, sx, sy, w, h, bounds.x, bounds.y, bounds.w, bounds.h);
  }};
}

export function courageSceneryLayers(atlas: HTMLImageElement | undefined, view: Rect, player: Point,
  pickedApples: number, seated: boolean): DepthLayer[] {
  if (!atlas?.naturalWidth) return [];
  const visible = [...stamps, ...fruit.slice(pickedApples)];
  const layers: DepthLayer[] = [];
  for (const stamp of visible) {
    const r = stamp.rect;
    if (r.x + r.w < view.x || r.y + r.h < view.y || r.x > view.x + view.w || r.y > view.y + view.h) continue;
    layers.push({
      y: seated && stamp.name === "bench" ? player.y - 1 : contactDepth(stamp, player.x),
      outline: { image: atlas, frame: stamp.frame, scale: 1 / scale },
      draw: c => paint(c, atlas, stamp),
    });
  }
  return layers;
}

const tallFrames = new Map(
  stamps.filter(stamp => courageSightlineNames.has(stamp.name))
    .map(stamp => [stamp.frame, stamp] as const),
);
const stampAlpha = new WeakMap<HTMLImageElement, Map<Stamp, Uint8Array>>();
function getStampAlpha(atlas: HTMLImageElement, stamp: Stamp) {
  let masks = stampAlpha.get(atlas);
  if (!masks) {
    masks = new Map();
    stampAlpha.set(atlas, masks);
  }
  let alpha = masks.get(stamp);
  if (!alpha) {
    const [sx, sy, w, h] = stamp.frame;
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(atlas, sx, sy, w, h, 0, 0, w, h);
    const rgba = c.getImageData(0, 0, w, h).data;
    alpha = new Uint8Array(w * h);
    for (let p = 0; p < alpha.length; p++) alpha[p] = rgba[4 * p + 3];
    masks.set(stamp, alpha);
  }
  return alpha;
}
function coversNearFace(stamp: Stamp, x: number, y: number) {
  const r = stamp.rect;
  const { left, right, top, bottom } = courageFaceSampleBounds;
  return x + right >= r.x && x + left <= r.x + r.w && y + bottom >= r.y && y + top <= r.y + r.h;
}

const sightBuffers = new WeakMap<HTMLCanvasElement, { actor: CanvasRenderingContext2D, mask: CanvasRenderingContext2D }>();
let sightBrush: HTMLCanvasElement | undefined;
function faceBrush() {
  if (sightBrush) return sightBrush;
  const brush = document.createElement("canvas");
  const { halfWidth, top, bottom } = courageFaceBrushBounds;
  brush.width = 2 * halfWidth; brush.height = bottom - top;
  const c = brush.getContext("2d")!, pixels = c.createImageData(brush.width, brush.height);
  for (let y = 0; y < brush.height; y++) {
    for (let x = 0; x < brush.width; x++)
      pixels.data[(y * brush.width + x) * 4 + 3] = Math.round(255 * courageSightlineOpacity(x + .5 - halfWidth, y + .5 + top));
  }
  c.putImageData(pixels, 0, 0);
  sightBrush = brush;
  return brush;
}

export function prepareCourageSightline(atlas: HTMLImageElement) {
  for (const stamp of tallFrames.values()) getStampAlpha(atlas, stamp);
  faceBrush();
}

export function courageActorSightline(c: CanvasRenderingContext2D, atlas: HTMLImageElement | undefined,
  layers: readonly DepthLayer[], player: Point, seated: boolean, drawSprite: (surface: CanvasRenderingContext2D) => void) {
  if (!atlas?.naturalWidth) return;
  const { x: px, y: py } = player;
  const faceBaseline = py + (seated ? 3 * courageActorScale : 0);
  const covers: Stamp[] = [];
  for (const layer of layers) {
    if (layer.y <= player.y || !layer.outline || !("frame" in layer.outline)) continue;
    const stamp = tallFrames.get(layer.outline.frame);
    if (stamp && coversNearFace(stamp, px, faceBaseline)) covers.push(stamp);
  }
  if (!covers.length) return;
  const masks = covers.map(stamp => ({stamp, alpha: getStampAlpha(atlas, stamp)}));
  const strength = courageSightlineStrength(px, faceBaseline, (x, y) => {
    let open = 1;
    for (const {stamp, alpha} of masks) {
      const [, , w, h, ox, oy] = stamp.frame;
      const ix = Math.floor((x + .5 - ox) / scale), iy = Math.floor((y + .5 - oy) / scale);
      if (ix >= 0 && iy >= 0 && ix < w && iy < h)
        open *= 1 - alpha[iy * w + ix] / 255;
    }
    return 255 * (1 - open);
  });
  if (strength < .01) return;

  // Rasterize the real pose once on the same device-pixel grid as the world. The usual
  // depth pass and the local reveal share its pixels, including equipment and animation.
  let buffers = sightBuffers.get(c.canvas);
  if (!buffers) {
    buffers = { actor: document.createElement("canvas").getContext("2d")!, mask: document.createElement("canvas").getContext("2d")! };
    sightBuffers.set(c.canvas, buffers);
  }
  const { actor, mask } = buffers;
  const t = c.getTransform();
  const bounds = courageActorBounds;
  const left = Math.floor((px + bounds.x) * t.a + t.e), top = Math.floor((py + bounds.y) * t.d + t.f);
  const width = Math.ceil(bounds.w * t.a) + 2, height = Math.ceil(bounds.h * t.d) + 2;
  for (const surface of [actor, mask]) {
    if (surface.canvas.width !== width || surface.canvas.height !== height) {
      surface.canvas.width = width;
      surface.canvas.height = height;
    }
    surface.resetTransform();
    surface.clearRect(0, 0, width, height);
    surface.setTransform(t.a, t.b, t.c, t.d, t.e - left, t.f - top);
    surface.imageSmoothingEnabled = false;
  }
  drawSprite(actor);
  for (const stamp of covers) paint(mask, atlas, stamp);
  mask.globalCompositeOperation = "destination-in";
  mask.imageSmoothingEnabled = true;
  mask.drawImage(faceBrush(), px - courageFaceBrushBounds.halfWidth, faceBaseline + courageFaceBrushBounds.top);
  mask.resetTransform();
  mask.globalCompositeOperation = "source-in";
  mask.drawImage(actor.canvas, 0, 0);
  mask.globalCompositeOperation = "source-over";
  const compositeAtPlayer = (surface: CanvasRenderingContext2D, image: HTMLCanvasElement, opacity: number) => {
    surface.save();
    surface.globalAlpha *= opacity;
    surface.drawImage(image, (left - t.e) / t.a, (top - t.f) / t.d, width / t.a, height / t.d);
    surface.restore();
  };
  return {
    draw: (surface: CanvasRenderingContext2D) => compositeAtPlayer(surface, actor.canvas, 1),
    reveal: () => compositeAtPlayer(c, mask.canvas, strength),
  };
}
