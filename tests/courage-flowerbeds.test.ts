import assert from "node:assert/strict";
import test from "node:test";
import { canStand, canTravelBetween, findPath, touchingHazard } from "../src/core.ts";
import { scenes } from "../src/maps.ts";
import { courageLandmarks } from "../src/courage-layout.ts";
import { nearbyInteraction, clickedInteraction } from "../src/interaction.ts";

const map = scenes.challenge;
test("the terraced beds keep flowers, creek eggs, and the bird-watching lawn accessible", () => {
  const bench = map.spots.find(spot => spot.id === "rest")!;
  for (const id of ["flowers","wreath","dew","drop","sunset","firefly","courage","prism-lily","prism-peony"]) {
    const spot = map.spots.find(spot => spot.id === id)!;
    assert.equal(nearbyInteraction(spot.approach, map.spots)?.id,id);
    assert.deepEqual(findPath(bench.approach,spot.approach,map,map.hazards)?.at(-1),spot.approach);
  }
  const birds = map.spots.find(spot => spot.id === "courage-birds")!;
  const watch = { x:140, y:232 };
  assert.ok(canTravelBetween(birds.approach,watch,map,map.hazards));
  assert.equal(touchingHazard(courageLandmarks.gardener,map.hazards,20),undefined);
  for (const point of [{x:474,y:791},{x:170,y:749},{x:454,y:510}]) {
    assert.equal(canStand(point,map.walls,map.bounds,map.floor),false);
  }
});

test("dense plants stop feet at the roots, leaving the paving behind their hanging flowers open", () => {
  const free = [[96,582],[991,237],[1210,231],[942,382],[403,823],[210,666],[231,677]];
  const rooted = [[103,690],[1007,293],[946,411],[1247,242],[408,817],[938,645]];
  for (const [points,expected] of [[free,true],[rooted,false]] as const) {
    for (const [x,y] of points) assert.equal(canStand({x,y},map.walls,map.bounds,map.floor),expected,`${x},${y}`);
  }
});

test("five illustrated discoveries respond to taps on the props and are separate from the orchard harvest", () => {
  const taps = [
    ["courage-hollyhock",101,646],["courage-birds",152,196],["courage-birds",223,154],["courage-theater",802,127],
    ["courage-sluice",936,297],["courage-apple-run",1199,481],["apple",1294,341],
  ] as const;
  for (const [id,x,y] of taps) {
    const spot = map.spots.find(spot => spot.id === id)!;
    assert.equal(clickedInteraction({x,y},map.spots)?.id,id);
    assert.equal(nearbyInteraction(spot.approach,map.spots)?.id,id);
  }
});

test("touching the illustrated outer petals picks the flower while its empty corners remain walkable", () => {
  for (const [id,x,y] of [
    ["prism-lily",1034,517],["prism-lily",1023,530],["prism-lily",1048,525],
    ["prism-peony",1171,397],["prism-peony",1163,407],["prism-peony",1188,408],
    ["courage",1126,87],["courage",1099,122],["courage",1158,100],
  ] as const) assert.equal(clickedInteraction({x,y},map.spots)?.id,id);
  for (const [x,y] of [[1031,489],[1005,520],[1067,522],[1023,517],[1024,538],
    [1161,368],[1143,397],[1208,394],[1162,397],[1189,418],[1099,86],[1158,133]]) {
    assert.equal(clickedInteraction({x,y},map.spots),undefined);
  }
});
