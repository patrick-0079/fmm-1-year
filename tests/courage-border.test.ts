import test from "node:test";
import assert from "node:assert/strict";
import { canTravelBetween, polygonContains } from "../src/core.ts";
import { scenes } from "../src/maps.ts";
import { courageBorder } from "../src/courage-border.ts";

test("the south gate posts occlude their painted timber, leaving the full passage clear", () => {
  const [west,east] = courageBorder;
  for (const [layer,x] of [[west,607],[east,741]] as const) {
    for (const y of [852,876,902]) assert.ok(polygonContains({x,y},layer.points));
    for (const dx of [-18,18]) assert.ok(!polygonContains({x:x+dx,y:876},layer.points));
    assert.ok(layer.y > 902);
  }
  const map = scenes.challenge;
  for (const x of [650,676,703]) {
    assert.ok(canTravelBetween({x,y:836},{x,y:935},map));
    assert.ok(courageBorder.every(layer => !polygonContains({x,y:896},layer.points)));
  }
});
