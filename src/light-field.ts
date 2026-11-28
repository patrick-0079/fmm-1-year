import { lightEnergyAt, lightExposure } from "./light-falloff.ts";

export interface FieldLight {
  x: number;
  y: number;
  /** Distance to the transparent edge, in map pixels. */
  radius: number;
  color: string;
  strength?: number;
  selfLit?: boolean;
}

/** Bake illumination once per layout. Combine light before applying it to the scenery. */
export function bakeLightField(width: number, height: number, lights: readonly FieldLight[], pixelScale = .5) {
  const shade = document.createElement("canvas"), glow = document.createElement("canvas");
  const w = Math.max(1, Math.ceil(width * pixelScale)), h = Math.max(1, Math.ceil(height * pixelScale));
  shade.width = glow.width = w;
  shade.height = glow.height = h;
  const scaleX = w / width, scaleY = h / height;
  // Total energy, tinted energy, and three energy-weighted linear colour channels.
  const sums = new Float32Array(w * h * 5);
  for (const lamp of lights) {
    if (!(lamp.radius > 0)) continue;
    const rgb = Number.parseInt(lamp.color.slice(1), 16);
    const red = (rgb >> 16) & 255, green = (rgb >> 8) & 255, blue = rgb & 255;
    const strength = lamp.strength ?? 1;
    const left = Math.max(0, Math.floor((lamp.x - lamp.radius) * scaleX));
    const right = Math.min(w, Math.ceil((lamp.x + lamp.radius) * scaleX));
    const top = Math.max(0, Math.floor((lamp.y - lamp.radius) * scaleY));
    const bottom = Math.min(h, Math.ceil((lamp.y + lamp.radius) * scaleY));
    for (let y = top; y < bottom; y++) {
      const dy = ((y + .5) / scaleY - lamp.y) / lamp.radius;
      for (let x = left; x < right; x++) {
        const dx = ((x + .5) / scaleX - lamp.x) / lamp.radius;
        const energy = strength * strength * lightEnergyAt(dx * dx + dy * dy);
        const i = (y * w + x) * 5;
        sums[i] += energy;
        if (lamp.selfLit) continue;
        sums[i + 1] += energy;
        sums[i + 2] += energy * red * red;
        sums[i + 3] += energy * green * green;
        sums[i + 4] += energy * blue * blue;
      }
    }
  }
  const maskCtx = shade.getContext("2d")!, glowCtx = glow.getContext("2d")!;
  const mask = maskCtx.createImageData(w, h), tint = glowCtx.createImageData(w, h);
  for (let n = 0; n < w * h; n++) {
    const i = n * 5, p = n * 4, total = sums[i], colored = sums[i + 1];
    if (!total) continue;
    const alpha = 255 * lightExposure(total);
    mask.data[p + 3] = alpha;
    if (!colored) continue;
    tint.data[p] = Math.sqrt(sums[i + 2] / colored);
    tint.data[p + 1] = Math.sqrt(sums[i + 3] / colored);
    tint.data[p + 2] = Math.sqrt(sums[i + 4] / colored);
    tint.data[p + 3] = alpha * colored / total;
  }
  maskCtx.putImageData(mask, 0, 0);
  glowCtx.putImageData(tint, 0, 0);
  return { shade, glow };
}

const fixtureFields = new WeakMap<readonly FieldLight[], ReturnType<typeof bakeLightField>>();
export function applyFixtureLighting(c: CanvasRenderingContext2D, width: number, height: number, lights: readonly FieldLight[], power: number) {
  if (power <= 0) return;
  let field = fixtureFields.get(lights);
  if (!field) {
    field = bakeLightField(width, height, lights);
    fixtureFields.set(lights, field);
  }
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.globalAlpha = power;
  c.drawImage(field.shade, 0, 0, width, height);
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = power * .42;
  c.drawImage(field.glow, 0, 0, width, height);
  c.restore();
}

let transition: HTMLCanvasElement | undefined;
/** Crossfade two translucent grades in isolation so the scene receives exactly one overlay. */
export function drawLightTransition(c: CanvasRenderingContext2D, first: HTMLCanvasElement, next: HTMLCanvasElement,
  mix: number, width: number, height: number) {
  if (first === next || mix <= 0 || mix >= 1) {
    c.drawImage(mix >= 1 ? next : first, 0, 0, width, height);
    return;
  }
  transition ??= document.createElement("canvas");
  if (transition.width !== first.width) transition.width = first.width;
  if (transition.height !== first.height) transition.height = first.height;
  const ctx = transition.getContext("2d")!;
  ctx.clearRect(0, 0, transition.width, transition.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1 - mix;
  ctx.drawImage(first, 0, 0);
  // The two premultiplied snapshots have complementary weights.
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = mix;
  ctx.drawImage(next, 0, 0);
  c.drawImage(transition, 0, 0, width, height);
}
