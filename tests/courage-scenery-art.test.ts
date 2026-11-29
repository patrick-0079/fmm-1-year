import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { courageFaceBrushBounds, courageFaceSampleBounds, courageFaceSamples, courageSightlineNames, courageSightlineOpacity, courageSightlineStrength } from "../src/courage-sightline.ts";
import { courageActorBounds, courageActorScale } from "../src/courage-actors.ts";
import { courageBloomFrames, couragePlantingFrames, couragePropFrames, type AtlasEntry } from "../src/courage-planting-frames.ts";
import { canStand } from "../src/core.ts";
import { scenes } from "../src/maps.ts";
import { courageLandmarks, courageRareBloomBounds } from "../src/courage-layout.ts";

const atlasFile = fileURLToPath(new URL("../src/assets/courage-canopy.webp", import.meta.url));
const decoded = sharp(atlasFile).extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });

function alphaAt(data: Uint8Array, width: number, frame: AtlasEntry, x: number, y: number) {
  const [, sx, sy, w, h, ox, oy] = frame;
  if (x < ox || y < oy || x >= ox + w || y >= oy + h) return 0;
  return data[(sy + y - oy) * width + sx + x - ox];
}

test("low daisies leave the paths clear and the entire actor in front of the bench-side flowers", async () => {
  const { data, info } = await decoded;
  const scale = 15 / 16;
  for (const [feetX, feetY, halfWidth, height] of [
    [1151, 236, 8, 13], [326, 141, 8, 13],
    [1085, 688, 15, 55], // From the shoes to the head, beside the eastern bench.
  ]) {
    for (const [name, sx, sy, w, h, nativeX, nativeY] of couragePlantingFrames) {
      for (let dy = -height; dy <= 0; dy++) {
        for (let dx = -halfWidth; dx <= halfWidth; dx++) {
          const x = Math.floor((feetX + dx + .5) / scale - nativeX);
          const y = Math.floor((feetY + dy + .5) / scale - nativeY);
          if (x >= 0 && x < w && y >= 0 && y < h)
            assert.equal(data[(info.width * (sy + y) + sx + x)], 0, name + " covers the path");
        }
      }
    }
  }
});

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

test("low blooms around the garden are drawn entirely underneath the player", async () => {
  const { data, info: { width } } = await decoded;
  // Native painting coordinates at petals and leaves that used to show through the actor.
  const beds = [
    [1417, 786], [1275, 704], [1470, 852], [1395, 878], // beyond the bench and around (1338,757)
    [855, 650], [1035, 699], [1030, 836],                // both banks and the stream's end
    [940, 182], [1310, 245], [1364, 251], [1446, 251],  // theatre and Rabe's lane
    [1505, 519], [1493, 582],                             // apple track
    [60, 200], [106, 250], [159, 365], [31, 582],         // western approach
    [98, 860], [251, 902], [1122, 909], [1346, 904],      // flowers inside the southern fence
  ];
  for (const [cx, cy] of beds) {
    for (const frame of couragePlantingFrames) {
      for (let y = cy - 3; y <= cy + 3; y++) {
        for (let x = cx - 3; x <= cx + 3; x++) {
          assert.equal(alphaAt(data, width, frame, x, y), 0, `${frame[0]} covers low flowers at ${x},${y}`);
        }
      }
    }
  }
});

test("tall flower spikes and waterside iris bouquets keep their painted gaps", async () => {
  const { data, info: { width } } = await decoded;

  type Pixels = readonly (readonly [number, number])[];
  const checks: readonly [string, Pixels, Pixels][] = [
    ["hollyhock", [[106, 602], [103, 621], [99, 645]], [[100, 594], [111, 620], [121, 620]]],
    ["spring-iris", [[1045, 252], [1062, 258]], [[1057, 245], [1055, 240]]],
    ["sluice-iris", [[1014, 397], [1038, 410]], [[1004, 402], [1046, 405]]],
  ];
  for (const [id, solids, gaps] of checks) {
    const frame = couragePlantingFrames.find(([name]) => name === id)!;
    assert.ok(frame, id);
    for (const [x, y] of solids) assert.ok(alphaAt(data, width, frame, x, y) >= 220, id + " painted petal or stem");
    for (const [x, y] of gaps) assert.ok(alphaAt(data, width, frame, x, y) <= 8, id + " open ground between leaves");
  }
  function groupAlpha(prefix: string, x: number, y: number) {
    const group = couragePlantingFrames.filter(([name]) => name.startsWith(prefix));
    return Math.max(0, ...group.map(frame => alphaAt(data, width, frame, x, y)));
  }
  for (const [x, y] of [[1432, 632], [1435, 640], [1440, 625]]) {
    assert.ok(groupAlpha("bench-", x, y) < 8, "dirt path behind the east pink shrubs");
  }
});

test("raised flowering shrubs keep both their painted trunks and their blossoms when the player walks behind", async () => {
  const { data, info: { width } } = await decoded;
  // Native painting samples at the branch fork and one of the flowers above it.
  for (const [name, trunkX, trunkY, blossomX, blossomY] of [
    ["east-apple-daisy", 1484, 492, 1474, 432],
    ["north-flower-tree", 1054, 138, 1057, 55],
    ["north-west-pink", 428, 72, 447, 21],
    ["top-east-pink", 1330, 102, 1336, 48],
    ["nurse-east-white", 1509, 253, 1508, 194],
    ["bench-edge-pink", 1483, 774, 1484, 711],
    ["bench-left-pink", 1408, 734, 1407, 674],
    ["bench-right-pink", 1496, 681, 1459, 668],
  ] as const) {
    const frame = couragePlantingFrames.find(([id]) => id === name)!;
    assert.ok(courageSightlineNames.has(name), name);
    assert.ok(alphaAt(data, width, frame, trunkX, trunkY) >= 220, name + " trunk");
    assert.ok(alphaAt(data, width, frame, blossomX, blossomY) >= 220, name + " blossom");
  }
});

test("the nursery and raised rocks stay in the ground painting and block the player's feet", () => {
  assert.ok(couragePlantingFrames.every(([name]) => !name.startsWith("seed-") && !name.startsWith("garden-rock-")));
  const garden = scenes.challenge;
  const stand = (x: number, y: number) => canStand({x,y}, garden.walls, garden.bounds, garden.floor, garden.surfaces);
  for (const [x, y] of [
    [408,817], [447,789], [496,805], // nursery rim, soil and basket
    [749,745], [735,689], [791,759], [861,694], [912,806], // both banks of the lower bend
    [50,279], [281,194], [617,106], [640,169], [916,353], [1140,544], [1158,560], [1198,561],
    [290,774], [1054,280], [1006,352], [1074,333], [956,424], [936,446], [976,485], [959,603],
  ]) assert.equal(stand(x,y), false, "walkable painted stone or nursery at " + [x,y]);
  for (const [x, y] of [[675,837], [391,819], [438,836], [483,744], [526,808], [914,535], [697,756], [212,212]]) {
    assert.equal(stand(x,y), true, "lost path beside the nursery, bridge or rocks at " + [x,y]);
  }
});

test("the two collectible garden flowers keep their original roots while the ground painting fits below the knees", () => {
  for (const [id, root] of [["prism-lily", courageLandmarks.lily], ["prism-peony", courageLandmarks.peony]] as const) {
    const [, , , w, h, nativeX, nativeY, foot] = courageBloomFrames[id];
    const bounds = courageRareBloomBounds[id];
    assert.deepEqual(root, {x:Math.round((nativeX + w / 2) * 15 / 16), y:Math.round(foot * 15 / 16)});
    assert.equal(bounds.x + bounds.w / 2, root.x);
    assert.equal(bounds.y + (foot - nativeY) * bounds.h / h, root.y);
    assert.ok(bounds.w >= 27 && bounds.w <= 29 && bounds.h >= 21 && bounds.h <= 23, id);
    assert.ok(Math.abs(bounds.w / bounds.h - w / h) < .001);
    assert.equal(courageSightlineNames.has(id), false);
  }
});

test("courage characters keep the anniversary garden proportions and their face fits the foreground buffers", () => {
  assert.equal(courageActorScale, scenes.challenge.width / scenes.garden.width);
  assert.equal(courageActorScale, scenes.challenge.height / scenes.garden.height);
  const { halfWidth, top, bottom } = courageFaceBrushBounds;
  const samples = courageFaceSampleBounds;
  for (const {x, y} of courageFaceSamples) {
    assert.ok(Math.round(x) >= samples.left && Math.round(x) <= samples.right);
    assert.ok(Math.round(y) >= samples.top && Math.round(y) <= samples.bottom);
  }
  // Check all nontransparent brush pixels, including the hairline above the old 84px crop.
  for (let y = -110; y <= 20; y++) for (let x = -65; x <= 65; x++) {
    if (courageSightlineOpacity(x + .5, y + .5) <= 0) continue;
    assert.ok(x >= -halfWidth && x < halfWidth && y >= top && y < bottom);
    assert.ok(x >= courageActorBounds.x && x < courageActorBounds.x + courageActorBounds.w);
    assert.ok(y >= courageActorBounds.y && y < courageActorBounds.y + courageActorBounds.h);
  }
});

test("dense crowns, the bird perch, the puppet stage and the rolling track leave the actor's face visible", async () => {
  const { data, info: { width } } = await decoded;
  const scale = 15 / 16;
  for (const [id, x, y] of [
    ["apple-tree", 1264, 321], ["nw-tree", 192, 104], ["north-tree", 656, 66],
    ["ancient-tree", 457, 287], ["theatre", 723, 134], ["theatre", 727, 161],
    ["rolling-track", 1199, 525], ["bird-perch", 186, 169],
  ] as const) {
    assert.ok(courageSightlineNames.has(id));
    const [, sx, sy, w, h, ox, oy] = couragePropFrames.find(([name]) => name === id)!;
    const strength = courageSightlineStrength(x, y, (px, py) => {
      const ix = Math.floor((px + .5) / scale - ox), iy = Math.floor((py + .5) / scale - oy);
      return ix >= 0 && iy >= 0 && ix < w && iy < h ? data[(sy + iy) * width + sx + ix] : 0;
    });
    assert.ok(strength > .45, id + " " + x + ", " + y);
    assert.ok(strength * courageSightlineOpacity(0, -27 * courageActorScale) > .45);
    assert.ok(strength * courageSightlineOpacity(0, 1) < .12);
    assert.equal(courageSightlineOpacity(32 * courageActorScale, -27 * courageActorScale), 0);
  }
  assert.equal(courageSightlineStrength(200, 160, () => 0), 0);
  assert.equal(courageSightlineStrength(200, 160, x => x === 200 ? 255 : 0), 0);
});
