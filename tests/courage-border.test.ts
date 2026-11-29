import test from "node:test";
import assert from "node:assert/strict";
import { canStand, canTravelBetween, findPath, obstacleContainsFoot, polygonContains } from "../src/core.ts";
import { scenes } from "../src/maps.ts";
import { courageBorder } from "../src/courage-border.ts";
import { courageLampFootprints, courageLanternLayers, courageLanterns } from "../src/courage-lanterns.ts";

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

test("all six lanterns have a solid post between reachable positions in front and behind", () => {
  const map = scenes.challenge;
  for (const [i, lamp] of courageLanterns.entries()) {
    const foot = {x:lamp.x, y:lamp.foot-1};
    const front = {x:lamp.x, y:lamp.foot+5}, back = {x:lamp.x, y:lamp.foot-24};
    assert.ok(lamp.y + 8 < lamp.mount && lamp.mount < lamp.foot);
    assert.ok(courageLanternLayers[i].y > back.y && courageLanternLayers[i].y < front.y);
    assert.ok(obstacleContainsFoot(foot, courageLampFootprints[i]));
    assert.equal(canStand(foot,map.walls,map.bounds,map.floor),false);
    for (const point of [front,back]) {
      assert.ok(canStand(point,map.walls,map.bounds,map.floor),JSON.stringify(point));
      assert.deepEqual(findPath(map.spawn,point,map,map.hazards).at(-1),point);
    }
    assert.equal(canTravelBetween(back, front, map),false);
  }
});
