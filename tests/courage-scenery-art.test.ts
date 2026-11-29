import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { courageSightlineNames, courageSightlineOpacity, courageSightlineStrength } from "../src/courage-sightline.ts";
import { courageBloomFrames, couragePlantingFrames, couragePropFrames, type AtlasEntry } from "../src/courage-planting-frames.ts";

const atlasFile = fileURLToPath(new URL("../src/assets/courage-canopy.webp", import.meta.url));
const decoded = sharp(atlasFile).extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });

test("every courage foreground frame fits the atlas and painting, with a clear sampling gutter", async () => {
  const { data, info: { width, height } } = await decoded;
  const frames = [...couragePropFrames, ...Object.values(courageBloomFrames), ...couragePlantingFrames];
  const used = new Uint8Array(width * height);
  assert.equal(new Set(frames.map(frame => frame[0])).size, frames.length);

  for (const [name, sx, sy, w, h, x, y, feet, profile] of frames) {
    assert.ok(sx >= 1 && sy >= 1 && w > 0 && h > 0 && sx + w < width && sy + h < height, name);
    assert.ok(x >= 0 && y >= 0 && x + w <= 1536 && y + h <= 1024 && feet >= 0 && feet <= 1024, name);
    if (profile) assert.ok(profile.every(([px], i) => i === 0 || px > profile[i - 1][0]), name);
    let ink = 0;
    for (let row = sy - 1; row <= sy + h; row++) {
      for (let col = sx - 1; col <= sx + w; col++) {
        const p = row * width + col;
        if (row < sy || row >= sy + h || col < sx || col >= sx + w) {
          assert.equal(data[p], 0, name + " sampling gutter");
        } else {
          if (used[p]) assert.fail(name + " overlaps another frame");
          used[p] = 1;
          ink += data[p];
        }
      }
    }
    assert.ok(ink > 255, name);
  }
});

test("climbing spikes, iris bouquets, hedge daisies and seedbed stones keep their painted gaps", async () => {
  const { data, info: { width } } = await decoded;
  function alphaAt(frame: AtlasEntry, px: number, py: number) {
    const [, sx, sy, w, h, x, y] = frame;
    if (px < x || py < y || px >= x + w || py >= y + h) return 0;
    return data[(sy + py - y) * width + sx + px - x];
  }

  type Pixels = readonly (readonly [number, number])[];
  const checks: readonly [string, Pixels, Pixels][] = [
    ["hollyhock", [[106, 602], [103, 621], [99, 645]], [[100, 594], [111, 620], [121, 620]]],
    ["spring-iris", [[1045, 252], [1062, 258]], [[1057, 245], [1055, 240]]],
    ["sluice-iris", [[1014, 397], [1038, 410]], [[1004, 402], [1046, 405]]],
    ["east-hedge-gold", [[1310, 245], [1325, 242]], [[1303, 243], [1333, 243]]],
    ["theater-east-daisy", [[939, 166], [939, 182]], [[927, 165], [932, 176]]],
  ];
  for (const [id, solids, gaps] of checks) {
    const frame = couragePlantingFrames.find(([name]) => name === id)!;
    assert.ok(frame, id);
    for (const [x, y] of solids) assert.ok(alphaAt(frame, x, y) >= 220, id + " painted petal or stem");
    for (const [x, y] of gaps) assert.ok(alphaAt(frame, x, y) <= 8, id + " open ground between leaves");
  }
  function groupAlpha(prefix: string, x: number, y: number) {
    const group = couragePlantingFrames.filter(([name]) => name.startsWith(prefix));
    return Math.max(...group.map(frame => alphaAt(frame, x, y)));
  }
  for (const [x, y] of [[1432, 632], [1435, 640], [1440, 625]]) {
    assert.ok(groupAlpha("bench-", x, y) < 8, "dirt path behind the east pink shrubs");
  }
  for (const [x, y] of [[563, 905], [561, 910], [566, 913]]) {
    assert.ok(groupAlpha("gate-west-", x, y) < 8, "dirt path behind the south planting");
  }
  assert.ok(groupAlpha("seed", 438, 862) > 220, "near stone rim");
  assert.ok(groupAlpha("seed", 433, 892) < 8, "grass beside the stone rim");
  assert.ok(groupAlpha("seed", 476, 837) < 8, "exposed soil between seedlings");
});

test("dense tree crowns, the puppet stage, rolling track and rare flowers reveal the actor's face and retain cover around it", async () => {
  const { data, info: { width } } = await decoded;
  const scale = 15 / 16;
  const frames = [...couragePropFrames, ...Object.values(courageBloomFrames)];
  for (const [id, x, y] of [
    ["apple-tree", 1264, 321], ["nw-tree", 192, 104], ["north-tree", 656, 66],
    ["ancient-tree", 457, 287], ["theatre", 723, 134], ["theatre", 727, 161],
    ["rolling-track", 1199, 525], ["prism-peony", 1167, 418],
  ] as const) {
    assert.ok(courageSightlineNames.has(id));
    const [, sx, sy, w, h, ox, oy] = frames.find(([name]) => name === id)!;
    const strength = courageSightlineStrength(x, y, (px, py) => {
      const ix = Math.floor((px + .5) / scale - ox), iy = Math.floor((py + .5) / scale - oy);
      return ix >= 0 && iy >= 0 && ix < w && iy < h ? data[(sy + iy) * width + sx + ix] : 0;
    });
    assert.ok(strength > .45, id + " " + x + ", " + y);
    assert.ok(strength * courageSightlineOpacity(0, -33) > .45);
    assert.ok(strength * courageSightlineOpacity(0, 1) < .12);
    assert.equal(courageSightlineOpacity(40, -33), 0);
  }
  assert.equal(courageSightlineStrength(200, 160, () => 0), 0);
  assert.equal(courageSightlineStrength(200, 160, x => x === 200 ? 255 : 0), 0);
});
