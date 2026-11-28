import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { equipmentParts } from "../src/equipment.ts";
import { jewelryCell, jewelryFrame, jewelryStride } from "../src/costume-frames.ts";
import frames from "../src/wardrobe-icons.json" with { type: "json" };

test("both heart clips keep an open centre and a visible rim at wearable scale", async () => {
  const [clip] = equipmentParts({hair:"heartClip"}, "standing", 0);
  const size = Math.round(clip.w);
  const {left, top, width, height} = jewelryFrame(9);
  const atlasFrames: [string, number[]][] = [
    ["wardrobe-icons.webp", frames.heartClip],
    ["worn-jewelry.webp", [left, top, width, height]],
  ];
  for (const [name, [left, top, width, height]] of atlasFrames) {
    const alpha = await sharp(fileURLToPath(new URL("../src/assets/" + name, import.meta.url)))
      .extract({left, top, width, height}).resize(size, size, {fit:"fill"})
      .ensureAlpha().extractChannel("alpha").raw().toBuffer();
    const middle = (size - 1) / 2;
    for (const y of [Math.round(size * .3), Math.round(size * .4)]) {
      const row = alpha.subarray(y * size, (y + 1) * size);
      assert.ok(row[Math.floor(middle)] < 16 && row[Math.ceil(middle)] < 16, name + " must show the hair through its centre");
      assert.ok(Math.max(...row.subarray(0, Math.floor(middle))) > 120 && Math.max(...row.subarray(Math.ceil(middle) + 1)) > 120,
        name + " needs a visible rim on both sides of the opening");
    }
  }
});

test("every worn accessory is separated by clear pixels on all four sides", async () => {
  const atlas = sharp(fileURLToPath(new URL("../src/assets/worn-jewelry.webp", import.meta.url)));
  const {data,info} = await atlas.ensureAlpha().extractChannel("alpha").raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height],[5*jewelryStride,2*jewelryStride]);
  const padding = (jewelryStride-jewelryCell)/2;
  for (let y=0; y<info.height; y++) for (let x=0; x<info.width; x++) {
    const px=x%jewelryStride, py=y%jewelryStride;
    if (px < padding || px >= padding+jewelryCell || py < padding || py >= padding+jewelryCell)
      assert.equal(data[y*info.width+x],0);
  }
});
