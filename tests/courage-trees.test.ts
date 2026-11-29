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
  for (const dy of [-10,0,10]) {
    const bridgeY = y+h/2+dy;
    assert.ok(canTravelBetween({x:x-12,y:bridgeY},{x:x+w+12,y:bridgeY},map));
  }
});
