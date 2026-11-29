import test from "node:test";
import assert from "node:assert/strict";
import { canStand, canTravelBetween, findPath } from "../src/core.ts";
import { clickedInteraction, nearbyInteraction } from "../src/interaction.ts";
import { anniversaryVisitors } from "../src/anniversary-visitor-spots.ts";
import { scenes } from "../src/maps.ts";

test("anniversary guests have reachable feet and distinct keyboard and pointer targets", () => {
  for (const {scene, spot} of anniversaryVisitors) {
    const map = scenes[scene];
    const canStandHere = (p: {x:number; y:number}) => canStand(p, map.walls, map.bounds, map.floor, map.surfaces);
    assert.ok(!canStandHere(spot), spot.id);
    assert.ok(canStandHere(spot.approach), spot.id);
    assert.ok(findPath(map.spawn, spot.approach, map)?.length, spot.id);
    assert.equal(nearbyInteraction(spot.approach, map.spots)?.id, spot.id);
    assert.equal(clickedInteraction({x:spot.x, y:spot.y - spot.markerOffset!}, map.spots)?.id, spot.id);
  }
});

test("the north garden path connects Rabe, the courage flower and the south exit", () => {
  const map = scenes.challenge;
  const guest = anniversaryVisitors.find(v => v.key === "rabe")!.spot;
  const flower = map.spots.find(s => s.id === "courage")!;
  const gate = map.spots.find(s => s.id === "return-gate")!;
  for (const start of [flower.approach, gate.approach]) {
    assert.deepEqual(findPath(start, guest.approach, map, map.hazards)?.at(-1), guest.approach);
    assert.deepEqual(findPath(guest.approach, start, map, map.hazards)?.at(-1), start);
  }
  assert.ok(!canTravelBetween({x:1255,y:129},{x:1197,y:129},map), "the northeast fence stops feet");
});
