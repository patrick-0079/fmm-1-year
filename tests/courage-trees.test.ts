import assert from "node:assert/strict";
import test from "node:test";
import { canStand, canTravelBetween, obstacleContainsFoot } from "../src/core.ts";
import { courageOutline } from "../src/courage-layout.ts";
import { creeks } from "../src/creek-layout.ts";
import { scenes } from "../src/maps.ts";

const map = scenes.challenge;

test("the old tree has a fenced bed, apple and bird trees stop feet at their painted roots", () => {
  for (const [label, x, y] of [
    ["老树围圃",454,510], ["苹果树根",1303,418], ["鸟庭老树根",93,185],
  ] as const) {
    assert.ok(map.walls.some(wall => wall.label === label && obstacleContainsFoot({x,y},wall)),label);
  }
  for (const [x,y] of [[182,520],[474,634],[1318,442],[138,232]]) {
    assert.ok(canStand({x,y},map.walls,map.bounds,map.floor),`clear lawn at ${x},${y}`);
  }
});

test("the painted outer ring, the path to the north garden and the stone bridge allow normal walking", () => {
  const paths = [
    [[713,970],[708,906],[685,858],[615,807],[552,764],[440,733],[316,698],[218,648],
      [135,586],[76,505],[63,451],[97,367],[151,309],[229,277],[306,248],[364,210],[400,161],
      [442,132],[520,104],[630,91],[742,82],[856,89],[932,105],[972,136],[991,177],[1020,211],
      [1096,222],[1181,219],[1205,195],[1209,158]],
    [[685,854],[645,796],[656,749],[714,678],[786,596],[854,577],[899,570],[1021,570],[1083,579],[1143,617],[1233,644]],
  ];
  for (const path of paths) {
    const p = courageOutline(path);
    for (let i = 1; i < p.length; i++) {
      assert.ok(canTravelBetween(p[i-1],p[i],map),`blocked paving from ${path[i-1]} to ${path[i]}`);
    }
  }
  const {x,y,w,h} = creeks.challenge.bridge;
  for (const dy of [-10,0,3]) {
    const bridgeY = y+h/2+dy;
    assert.ok(canTravelBetween({x:x-12,y:bridgeY},{x:x+w+12,y:bridgeY},map));
  }
});

test("the rear hedge, stone bridge abutment and creek rocks leave no isolated footholds", () => {
  for (const [x,y] of [[1186,68],[863,566],[1048,75],[1183,67],[1246,95],[954,597],[816,636]]) {
    assert.equal(canStand({x,y},map.walls,map.bounds,map.floor),false,`${x},${y}`);
  }
});

test("the painted creek blocks its spring, rock seams and shallow southern bend while the bank paths stay open", () => {
  for (const [x,y] of [
    [1110,248],[1020,372],[944,451],[868,576],
    [820,752],[831,760],[850,773],[902,796],
  ]) {
    assert.equal(canStand({x,y},map.walls,map.bounds,map.floor),false,`wet bank at ${x},${y}`);
  }
  for (const [a,b] of [
    [{x:966,y:660},{x:948,y:652}], // the paper boat on the east bank
    [{x:783,y:807},{x:849,y:815}], // the path beyond the western stones
    [{x:794,y:839},{x:953,y:839}], // the southern path past the end of the stream
  ]) {
    assert.ok(canTravelBetween(a,b,map));
    assert.ok(canTravelBetween(b,a,map));
  }
});

test("Rabe's heels block a directly overlapping player while her front and sides remain open", () => {
  for (let x = 1314; x <= 1319; x++) for (let y = 165; y <= 169; y++)
    assert.equal(canStand({x,y},map.walls,map.bounds,map.floor),false, "behind Rabe at " + [x,y]);
  for (const x of [1316,1318]) assert.equal(canStand({x,y:164},map.walls,map.bounds,map.floor),false);
  for (const [x,y] of [[1317,160],[1300,176],[1334,176],[1317,190],[1279,186]]) {
    assert.ok(canStand({x,y},map.walls,map.bounds,map.floor));
  }
});
