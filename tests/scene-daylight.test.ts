import assert from "node:assert/strict";
import test from "node:test";
import { lightEnergyAt, lightExposure } from "../src/light-falloff.ts";
import { daylightMix } from "../src/daylight-mix.ts";
import { worldTime } from "../src/day.ts";
import { drawSceneDaylight, drawWindowLightOnFloor } from "../src/scene-daylight.ts";

test("lamps feather to zero and intersect without doubling brightness", () => {
  const levels = Array.from({length: 101}, (_, i) => lightExposure(lightEnergyAt((i / 100) ** 2)));
  assert.ok(levels[0] > .8 && levels[50] > .4 && levels[50] < levels[0]);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] < levels[i - 1]);
  assert.equal(levels.at(-1), 0);
  assert.ok(levels[0] - levels[1] < 1 / 255 && levels[99] < 1 / 255);
  assert.equal(lightEnergyAt(1.01), 0);
  const single = lightEnergyAt(.25), overlapping = lightExposure(single * 2);
  assert.ok(overlapping > lightExposure(single) && overlapping < 1.4 * lightExposure(single));
  assert.ok(lightExposure(single * 20) < 1);
});

test("all four surfaces share continuous, monotonic clock transitions at the boundaries", () => {
  const phases = ["night", "dawn", "day", "dusk", "night"];
  for (const [i, at] of [5, 8, 17, 20].entries()) {
    const before = daylightMix(at - .4), center = daylightMix(at), after = daylightMix(at + .4);
    assert.equal(before.from, phases[i]);
    assert.ok(before.mix < 1e-8);
    assert.deepEqual([center.from, center.to], phases.slice(i, i + 2));
    assert.ok(Math.abs(center.mix - .5) < 1e-8);
    assert.ok(daylightMix(at - 1 / 60).mix < center.mix && center.mix < daylightMix(at + 1 / 60).mix);
    assert.deepEqual(after, { from: phases[i + 1], to: phases[i + 1], mix: 0 });
  }
  assert.deepEqual(daylightMix(23.99), daylightMix(0));
});

test("each daylight fade takes twenty real seconds on the running world clock", () => {
  for (const boundary of [540, 720, 1260, 1440]) {
    const light = (offset: number) => daylightMix(worldTime(boundary + offset).hours);
    const from = worldTime(boundary - 1).phase, to = worldTime(boundary).phase;
    assert.deepEqual(light(-10.001), { from, to: from, mix: 0 });
    for (const [offset, mix] of [[-5, .25], [0, .5], [5, .75]]) {
      const sample = light(offset);
      assert.deepEqual([sample.from, sample.to], [from, to]);
      assert.ok(Math.abs(sample.mix - mix) < 1e-9);
    }
    assert.deepEqual(light(10.001), { from: to, to, mix: 0 });
  }
});

test("room and garden lighting reuses its raster, keeps real lamps warm and changes light direction", () => {
  type Raster = { width: number; height: number; stops: string[]; directions: number[][]; data?: Uint8ClampedArray;
    draws: { source: Raster; alpha: number; mode: string }[] };
  const maps: Raster[] = [];
  const mockDocument = {
    createElement() {
      const map: Raster = { width: 0, height: 0, stops: [], directions: [], draws: [] };
      maps.push(map);
      const context = {
        globalAlpha: 1, globalCompositeOperation: "source-over",
        scale() {}, save() {}, restore() {}, fillRect() {}, clearRect() { map.draws.length = 0; },
        createLinearGradient(...coords: number[]) {
          map.directions.push(coords);
          return { addColorStop(_offset: number, rgba: string) { map.stops.push(rgba); } };
        },
        createImageData(w: number, h: number) { return { data: new Uint8ClampedArray(w * h * 4) }; },
        putImageData(pixels: {data: Uint8ClampedArray}) { map.data = pixels.data; },
        drawImage(source: Raster) { map.draws.push({ source, alpha: this.globalAlpha, mode: this.globalCompositeOperation }); },
      };
      return Object.assign(map, { getContext: () => context });
    },
  };
  const images: Raster[] = [], ctx = { globalAlpha: 1, drawImage(image: Raster) { images.push(image); }, save() {}, restore() {} };
  const draw = (scene: "room" | "garden" | "challenge", hour: number) =>
    drawSceneDaylight(ctx as unknown as CanvasRenderingContext2D, scene, daylightMix(hour));
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: mockDocument });
  try {
    const nights: Raster[] = [];
    for (const scene of ["room", "garden", "challenge"] as const) {
      const n = maps.length;
      draw(scene, 6); draw(scene, 12); draw(scene, 18); draw(scene, 22);
      const [dawn, day, dusk, night] = images.slice(-4);
      nights.push(night);
      assert.ok(dawn.directions[0][0] > dusk.directions[0][0]);
      assert.ok(dawn.directions[0][2] < dusk.directions[0][2]);
      assert.equal(day.draws.length, 0);
      assert.deepEqual(night.draws.map(d => d.mode), ["destination-out", "source-over"]);
      const [shade, glow] = night.draws.map(d => d.source);
      assert.equal(shade, dawn.draws[0].source);
      assert.equal(glow, dusk.draws[1].source);
      assert.ok(glow.data?.some((v, i, data) => i % 4 === 0 && v > data[i + 2] && data[i + 3] > 128));
      assert.notDeepEqual(dawn.stops, dusk.stops);
      const w = {room: 300, garden: 450, challenge: 720}[scene];
      assert.equal(night.width, w); assert.equal(night.height, w * 2 / 3);
      assert.equal(maps.length - n, 6);
      draw(scene, 17);
      const blended = images.at(-1)!;
      const [first, second] = blended.draws;
      assert.equal(first.source, day); assert.equal(second.source, dusk);
      assert.equal(first.alpha, .5); assert.equal(second.alpha, .5);
      const cacheSize = maps.length;
      draw(scene, 17.1); draw(scene, 22);
      assert.equal(images.at(-2), blended); assert.equal(images.at(-1), night);
      assert.equal(maps.length, cacheSize);
    }
    assert.notDeepEqual(nights[1].stops, nights[2].stops);
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("three sunset panes reach the soft edge beside the bed and leave the cake table clear", () => {
  const shears: number[] = [], panes: number[][] = [], gradients: number[][] = [];
  const tile = { width: 0, height: 0, getContext: () => ({
    save() {}, restore() {},
    transform(_a: number, _b: number, skew: number) { shears.push(skew); },
    fillRect(x: number, y: number, w: number, h: number) { if (w <= 42) panes.push([x,y,w,h]); },
    createLinearGradient(...coords: number[]) { gradients.push(coords); return { addColorStop() {} }; },
  }) };
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => tile } });
  const ctx = { globalAlpha: 1, save() {}, restore() {}, drawImage() {} } as unknown as CanvasRenderingContext2D;
  try {
    for (const hour of [6, 18]) drawWindowLightOnFloor(ctx, daylightMix(hour));
    assert.equal(panes.length, 6);
    const [morning, evening] = shears;
    assert.ok(morning < 0 && evening > 0);
    function sunsetReaches(x: number, y: number) {
      // Invert the projection from the three glass panes to actual floor coordinates.
      const u = ((x - 259) - evening * (y - 99)) / (1 - .035 * evening);
      const v = y - 99 - .035 * u;
      return x < 224 + tile.width && panes.slice(3).some(([left, top, w, h]) =>
        u >= left && u < left + w && v >= top && v < top + h);
    }
    assert.ok(sunsetReaches(424, 179));
    assert.ok(!sunsetReaches(428, 178) && !sunsetReaches(332, 166) && !sunsetReaches(300, 197));
    assert.deepEqual(gradients.at(-1), [415 - 224, 0, 427 - 224, 0]);
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
