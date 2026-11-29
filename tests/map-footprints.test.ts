import test from "node:test";
import assert from "node:assert/strict";
import { canStand, canTravelBetween, findPath, movePlayer } from "../src/core.ts";
import { scenes, type SceneId } from "../src/maps.ts";
import { creeks } from "../src/creek-layout.ts";
import { lightBrick, mirrorSpots, moonPlate } from "../src/ruins-map.ts";

function checkFeet(id: SceneId, open: number[][], solid: number[][]) {
  const map = scenes[id];
  for (const [clear, samples] of [[true, open], [false, solid]] as const) {
    for (const [x,y] of samples) {
      assert.equal(canStand({x,y}, map.walls, map.bounds, map.floor, map.surfaces), clear,
        `${id} ground at ${x},${y}`);
      if (clear) assert.deepEqual(findPath(map.spawn, {x,y}, map, map.hazards)?.at(-1), {x,y});
    }
  }
}

test("the room floor between the wicker basket and the balloon ties is reachable", () => {
  checkFeet("room", [[57,345],[88,345]], [[39,305],[56,373]]);
  assert.ok(canTravelBetween({x:114,y:345},{x:57,y:345},scenes.room));
});

test("garden feet follow the pond fence, western bench, cinema seats and balloon stall planting", () => {
  checkFeet("garden",
    [[78,391],[82,198],[620,291],[715,225],[197,440],[212,202],[250,185],[275,287]],
    [[100,150],[813,430],[53,365],[395,557],[482,559],[185,473],[650,264],[668,285],[250,206]]);
});

test("the garden screen leaves the rear route open and blocks only its platform", () => {
  const map = scenes.garden;
  const screen = map.spots.find(spot => spot.id === "danmaku")!;
  const behind = { x: 714, y: 174 };
  checkFeet("garden", [[behind.x, behind.y], [620, 235], [803, 228]], [[714, 262]]);
  assert.equal(canTravelBetween(behind, screen.approach, map), false);
  assert.deepEqual(findPath(behind, screen.approach, map, map.hazards)?.at(-1), screen.approach);
});

test("the garden south lantern can be approached behind its pier while both neighbouring passages stay open", () => {
  checkFeet("garden",
    [[514,540.2],[531,540],[450,568],[573,551],[566,568]],
    [[514,576],[536,554],[552,563]]);
  assert.ok(canTravelBetween({x:573,y:543},{x:573,y:569},scenes.garden));
});

test("the flower beds wrap around both sides of the cottage steps and leave the doorstep open", () => {
  checkFeet("garden", [[410,151.3],[470,150],[307,142],[577,139],[330,163],[550,161],[558,169]],
    [[326,138],[554,138],[350,146],[533,146],[367,156],[505,156],[410,161],[471,161]]);
  const map = scenes.garden;
  const door = map.spots.find(s => s.id === "door")!;
  assert.ok(canTravelBetween({x:446,y:175}, door.approach, map));
  assert.ok(canTravelBetween(door.approach, {x:446,y:117}, map));
  assert.equal(canTravelBetween({x:325,y:169}, {x:326,y:138}, map), false);
  assert.equal(canTravelBetween({x:558,y:169}, {x:554,y:138}, map), false);
});

test("feet stop at the north bridge lantern's stone base while the approach still leads directly onto the deck", () => {
  checkFeet("garden", [[786,66],[797,53],[799,59],[816,56],[847,56]], [[794,70],[797,71]]);
  const map = scenes.garden;
  const bridge = map.spots.find(s => s.id === "north-town-gate")!;
  assert.ok(canTravelBetween(bridge.approach, bridge, map));
  assert.ok(canTravelBetween(bridge, bridge.approach, map));
  assert.equal(canTravelBetween({x:795,y:58}, {x:795,y:71}, map), false);
});

test("both lower plaza fences stop feet at the stone and leave the centre path and both sides walkable", () => {
  checkFeet("garden",
    [[341,383],[352,386],[355,420],[543,382],[530,386],[525,420],[440,421]],
    [[338,392],[350,402],[363,406],[376,412],[547,392],[532,402],[518,406],[506,412]]);
  const map = scenes.garden;
  for (const x of [350,532]) {
    assert.equal(canTravelBetween({x,y:382},{x,y:425},map),false);
    assert.equal(canTravelBetween({x,y:425},{x,y:382},map),false);
  }
  assert.ok(canTravelBetween({x:440,y:382},{x:440,y:435},map));
});

test("the wish lawn joins the eastern road past the tree in either direction", () => {
  const map=scenes.town, west={x:596,y:340}, east={x:718,y:340};
  checkFeet("town", [[596,340],[610,340],[631,339],[665,333],[696,336],[718,340]],
    [[614,369],[634,358],[659,356],[682,353],[608,269]]);
  for (const [start,end] of [[west,east],[east,west]]) {
    const route=findPath(start,end,map);
    assert.deepEqual(route?.at(-1),end);
    let previous=start;
    for (const next of route!) {
      assert.ok(canTravelBetween(previous,next,map));
      assert.ok(next.y>=315 && next.y<=348,"the crossing stays by the tiles");
      previous=next;
    }
  }
  assert.ok(canTravelBetween(west,{x:627,y:340},map));
});

test("the picnic waterfall stops feet at the upper rocks, cliff and pool while the lawn stays connected", () => {
  const edges = [
    { lawn:{x:755,y:400}, water:{x:791,y:400} },
    { lawn:{x:773,y:440}, water:{x:791,y:440} },
    { lawn:{x:737,y:503}, water:{x:761,y:503} },
  ];
  const map = scenes.garden;
  for (const {lawn, water} of edges) {
    assert.deepEqual(findPath(map.spawn,lawn,map)?.at(-1),lawn);
    assert.equal(canStand(water,map.walls,map.bounds,map.floor),false);
    assert.equal(canTravelBetween(lawn,water,map),false);
    const route = findPath(lawn,water,map);
    let foot = lawn;
    for (const next of route ?? []) {
      assert.ok(canTravelBetween(foot,next,map));
      foot = next;
    }
    assert.notDeepEqual(foot,water);
    foot = lawn;
    for (let tick=0; tick<20; tick++) foot = movePlayer(foot,{x:1,y:0},.05,map.walls,map.bounds,map.floor);
    assert.ok(foot.x>lawn.x && foot.x<water.x);
    assert.ok(canStand(foot,map.walls,map.bounds,map.floor));
  }
});

test("both stream bridges admit crossings in each direction and stop feet at either rail", () => {
  for (const id of ["garden","challenge"] as const) {
    const b = creeks[id].bridge, left = {x:b.x-4,y:b.y+b.h/2}, right = {...left,x:b.x+b.w+4};
    for (const [a,z] of [[left,right],[right,left]]) assert.ok(canTravelBetween(a,z,scenes[id]));
    checkFeet(id, [], [[b.x+12,b.y+1],[b.x+b.w-12,b.y+b.h-2]]);
  }
});

test("the courage garden ends at the north hedge and keeps its flower approach and south exit open", () => {
  checkFeet("challenge", [[140,232],[757,198],[1053,549],[1134,149],[676,905],[606,925]],
    [[454,510],[1299,415],[1047,406],[606,916],[1134,53]]);
  assert.ok(canTravelBetween({x:676,y:836},{x:676,y:928},scenes.challenge));
  assert.deepEqual(scenes.challenge.spots.filter(spot => spot.portal).map(spot => spot.id), ["return-gate"]);
});

test("the two bronze mirror bases are solid and the engraved star tile stays walkable", () => {
  checkFeet("ruins", [[lightBrick.x,lightBrick.y],[551,309],[588,293]],
    mirrorSpots.map(s => [s.x,s.y+2]));
});

test("the moon dial blocks its face and pedestal while its controls remain reachable", () => {
  const front = { x: 330, y: 270 }, behind = { x: 330, y: 198 };
  const ruins = scenes.ruins;
  checkFeet("ruins", [[front.x,front.y],[behind.x,behind.y],[moonPlate.approach.x,moonPlate.approach.y]],
    [[330,215],[330,230],[330,242],[330,257],[305,231],[354,239]]);
  assert.equal(canTravelBetween(behind,front,ruins),false);
  assert.deepEqual(findPath(behind,front,ruins)?.at(-1),front);
});

test("walking around the campfire, kettle and star jar leaves the open meadow accessible", () => {
  checkFeet("meadow", [[109,70],[204,211],[267,143],[230,177]],
    [[198,194],[252,139],[232,161]]);
  const a = {x:198,y:177}, b = {x:198,y:210};
  assert.ok(!canTravelBetween(a,b,scenes.meadow));
  assert.deepEqual(findPath(a,b,scenes.meadow)?.at(-1), b);
});

test("the desk leg and chair leave a lane on the bare boards to the east", () => {
  checkFeet("room", [[77,244],[88,179]], [[62,249],[98,222]]);
  assert.ok(canTravelBetween({x:105,y:244},{x:77,y:244},scenes.room));
});

test("garden lamp bases, porch planters and the arch feet stop shoes while the adjacent paths stay open", () => {
  checkFeet("garden",
    [[302,512],[141,369],[401,433],[479,438],[790,350]],
    [[300,500],[155,475],[142,351],[385,425],[497,425],[411,161],[471,161],
      [284,135],[613,135],[623,106],[788,334],[601,298],[275,270],[802,266],[634,271],
      [602,483],[789,469],[357,398],[526,399]]);
  assert.ok(canTravelBetween({x:331,y:511},{x:300,y:511},scenes.garden));
  assert.ok(canTravelBetween({x:111,y:350},{x:124,y:350},scenes.garden));
});

test("the last stones on the courage trail and the tiles beside both ruined arcades stay connected", () => {
  checkFeet("challenge", [[1134,149],[1133,98]], [[1133,55]]);
  assert.ok(canTravelBetween({x:1134,y:149},{x:1133,y:98},scenes.challenge));
  checkFeet("ruins", [[226,267],[674,267],[254,171],[646,171]], [[211,270],[690,270]]);
  for (const x of [226,674]) {
    const north = {x,y:263}, south = {x,y:295};
    assert.ok(canTravelBetween(north,south,scenes.ruins));
    assert.ok(canTravelBetween(south,north,scenes.ruins));
  }
});
