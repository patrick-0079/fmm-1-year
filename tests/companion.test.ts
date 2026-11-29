import test from "node:test";
import assert from "node:assert/strict";
import { CompanionMotion, COMPANION_GAP, companionJoinPoint } from "../src/companion-motion.ts";
import { findPath, advancePath, canStand, canTravelBetween } from "../src/core.ts";
import { scenes } from "../src/maps.ts";
import { courageActorScale } from "../src/courage-actors.ts";

for (const [id, scene] of Object.entries(scenes)) {
  test(`companion follows real footsteps in ${id} without blocking travel or crossing solids`, () => {
    const scale = id === "challenge" ? courageActorScale : 1;
    const follower = new CompanionMotion(scale);
    follower.reset(scene.spawn);
    let player = { ...scene.spawn };
    let path = findPath(player, scene.spots[0].approach, scene, scene.hazards)!;
    assert.ok(path);
    for (let i = 0; i < 2400 && path.length; i++) {
      const step = advancePath(player, path, 0.05, scene);
      assert.equal(step.blocked, false);
      player = step.point;
      path = step.remaining;
      follower.update(player, scene, 0.05, true);
      assert.ok(Number.isFinite(follower.position.x));
      assert.ok(canStand(follower.position, scene.walls, scene.bounds, scene.floor, scene.surfaces));
    }
    assert.equal(path.length, 0);
    for (let i = 0; i < 60; i++) follower.update(player, scene, 0.05, true);
    assert.ok(Math.hypot(player.x - follower.position.x, player.y - follower.position.y) < COMPANION_GAP*scale+8);
  });
}

test("the larger garden companions keep a proportional gap on an open path and can join in narrow pockets", () => {
  const geometry = { bounds:{x:0,y:0,w:360,h:240}, walls:[] };
  const follower = new CompanionMotion(courageActorScale);
  let player = {x:110,y:120};
  follower.join(player,geometry,2);
  for (let i=0; i<100; i++) {
    player = {x:player.x+1,y:120};
    follower.update(player,geometry,.05,true,2);
  }
  assert.ok(Math.abs(player.x-follower.position.x-COMPANION_GAP*courageActorScale)<.01);
  const pocket = { bounds:{x:0,y:0,w:44,h:32}, walls:[] };
  const inside = {x:22,y:16};
  follower.join(inside,pocket,2);
  assert.ok(canTravelBetween(inside,follower.position,pocket));
  assert.ok(Math.hypot(inside.x-follower.position.x,inside.y-follower.position.y)>=12);
});

test("paused, suspended and sleeping companions do no movement or collision work", () => {
  const follower = new CompanionMotion();
  follower.reset({ x: 40, y: 40 });
  const unavailableGeometry = { get walls(): never { throw new Error("Should not inspect the map while paused"); } };
  for (let i = 0; i < 100; i++)
    follower.update({ x: 80, y: 40 }, unavailableGeometry as never, 0.05, false);
  follower.update({ x: 80, y: 40 }, unavailableGeometry as never, 0, true);
  assert.deepEqual(follower.position, { x: 40, y: 40 });
});

test("portals and same-scene respawns discard stale follower paths", () => {
  const follower = new CompanionMotion(), room = scenes.room;
  follower.reset(room.spawn);
  follower.update({ x: 1000, y: 1000 }, room, 0.05, false);
  follower.reset(scenes.garden.spawn);
  assert.deepEqual(follower.position, scenes.garden.spawn);
  follower.update({ x: 300, y: 300 }, room, 0.05, true);
  assert.ok(Math.hypot(follower.position.x-300,follower.position.y-300)>=24);
  assert.ok(canStand(follower.position,room.walls,room.bounds,room.floor,room.surfaces));
});

test("joining and map arrivals keep companions beside players at real scene interaction points", () => {
  for(const [id,scene] of Object.entries(scenes)) {
    for(const [label,player] of [["spawn",scene.spawn],...scene.spots.map(s=>[s.id,s.approach])] as const) {
      const at=companionJoinPoint(player,scene);
      assert.ok(canStand(at,scene.walls,scene.bounds,scene.floor,scene.surfaces),id+" "+label);
      assert.ok(canTravelBetween(player,at,scene),id+" "+label+" no path to pet");
      assert.ok(Math.hypot(at.x-player.x,at.y-player.y)>=24,id+" "+label+" pet must not cover player");
    }
  }
});

test("an idle companion takes a safe visible sidestep out of the player's body", () => {
  const scene=scenes.garden,player={x:354,y:327},follower=new CompanionMotion();
  const unchanged={...player};follower.reset(player);
  for(let i=0;i<30;i++) {
    const before={...follower.position};follower.update(player,scene,.05,true);
    assert.ok(Math.hypot(follower.position.x-before.x,follower.position.y-before.y)<=5.50001);
    assert.ok(canStand(follower.position,scene.walls,scene.bounds,scene.floor,scene.surfaces));
  }
  assert.ok(Math.hypot(follower.position.x-player.x,follower.position.y-player.y)>=COMPANION_GAP-.01);
  assert.deepEqual(player,unchanged);
});

test("without a walking direction, a resting pet finishes its greeting on the nearest side", () => {
  const geometry={bounds:{x:0,y:0,w:200,h:200},walls:[]},player={x:100,y:100};
  for(const side of [-1,1]) {
    const follower=new CompanionMotion();follower.reset({x:100+side*10,y:100},player);
    for(let i=0;i<20;i++) {
      follower.update(player,geometry,.05,true);
      assert.ok((follower.position.x-player.x)*side>=10);
    }
    assert.ok(Math.abs(follower.position.x-player.x)>=COMPANION_GAP-.01);
  }
});

const street = { bounds: { x: 0, y: 0, w: 420, h: 400 }, walls: [] };
const dt = 1/60;

for (const direction of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1},{x:.6,y:.8}]) {
  test(`walking into a pet clears the lane and leaves it behind, including the return trip (${direction.x}, ${direction.y})`, () => {
    const follower = new CompanionMotion(), player = {x:170,y:170};
    follower.reset({ x:player.x+32*direction.x, y:player.y+32*direction.y }, player);
    for (const sign of [1,-1,1]) {
      let minClearance = Infinity, lateral = 0;
      for (let frame = 0; frame < 60; frame++) {
        player.x += sign*direction.x*1.3;
        player.y += sign*direction.y*1.3;
        const before = follower.position;
        follower.update(player, street, dt, true);
        const dx = player.x-follower.position.x, dy = player.y-follower.position.y;
        minClearance = Math.min(minClearance, Math.hypot(dx,dy));
        lateral = Math.max(lateral, Math.abs(dx*direction.y-dy*direction.x));
        assert.ok(Math.hypot(before.x-follower.position.x,before.y-follower.position.y) <= 110*dt+1e-5);
      }
      const dx = player.x-follower.position.x, dy = player.y-follower.position.y;
      assert.ok(Math.abs(sign*(dx*direction.x+dy*direction.y)-COMPANION_GAP)<.01);
      assert.ok(lateral >= 20 && minClearance >= 15, `pass too close: ${lateral}, ${minClearance}`);
      const atRest = {...follower.position};
      for (let i=0;i<90;i++) follower.update(player,street,dt,true);
      assert.deepEqual(follower.position, atRest);
    }
  });
}

test("an immediate stop during a pass lets the pet go around and settle behind", () => {
  const player={x:101,y:100}, follower=new CompanionMotion();
  follower.join({x:100,y:100},street);
  for(let i=0;i<120;i++) {
    follower.update(player,street,dt,true);
    assert.ok(Math.hypot(player.x-follower.position.x,player.y-follower.position.y)>=15);
  }
  assert.deepEqual(follower.position,{x:71,y:100});
});

test("the companion uses the clear shoulder and waits in single-file passages", () => {
  for(const height of [20,75]) {
    const corridor={bounds:{x:0,y:0,w:240,h:height},walls:[]},
      player={x:48,y:height-9}, follower=new CompanionMotion();
    follower.join(player,corridor);
    let minY=follower.position.y;
    for(let i=0;i<75;i++) {
      player.x+=1.3;
      const before=follower.position;
      follower.update(player,corridor,dt,true);
      minY=Math.min(minY,follower.position.y);
      assert.ok(canTravelBetween(before,follower.position,corridor));
      assert.ok(Math.hypot(follower.position.x-before.x,follower.position.y-before.y)<=110*dt+1e-5);
      if(height===20 && player.x<80) assert.deepEqual(follower.position,{x:80,y:11});
    }
    if(height===75) assert.ok(minY<player.y-20,"blocked side must give way to the open shoulder");
    assert.ok(Math.abs(player.x-follower.position.x-COMPANION_GAP)<.01);
  }
});

test("the trailing pet follows a narrow right-angle passage around the inside wall", () => {
  const geometry={bounds:{x:0,y:0,w:240,h:190}, walls:[],
    floor:[{x:40,y:30},{x:60,y:30},{x:60,y:120},{x:185,y:120},{x:185,y:140},{x:40,y:140}]};
  const player={x:50,y:52}, follower=new CompanionMotion();
  follower.join(player,geometry);
  const route=findPath(player,{x:166,y:130},geometry);
  assert.ok(route);
  let path=route;
  for(let i=0;i<500;i++) {
    const step=advancePath(player,path,dt,geometry);
    Object.assign(player,step.point);path=step.remaining;
    const before=follower.position;
    follower.update(player,geometry,dt,true);
    assert.ok(canTravelBetween(before,follower.position,geometry));
    assert.ok(Math.hypot(follower.position.x-before.x,follower.position.y-before.y)<=110*dt+1e-5);
  }
  assert.equal(path.length,0);
  assert.ok(player.x-follower.position.x>29 && Math.abs(follower.position.y-player.y)<5);
});

test("joining uses all four current facings and selects a rear shoulder at a wall", () => {
  const player={x:100,y:100}, follower=new CompanionMotion();
  for (const [facing,rear] of [[0,{x:100,y:68}],[1,{x:132,y:100}],[2,{x:68,y:100}],[3,{x:100,y:132}]] as const) {
    follower.join(player,street,facing);
    assert.ok(Math.hypot(rear.x-follower.position.x,rear.y-follower.position.y)<.001);
    follower.update(player,street,dt,true,facing);
    assert.ok(Math.hypot(rear.x-follower.position.x,rear.y-follower.position.y)<.001);
  }
  const obstruction={...street,walls:[{x:96,y:65,w:8,h:17}]};
  follower.join(player,obstruction,0);
  assert.ok(follower.position.y < 85 && Math.abs(follower.position.x-100)>10);
  assert.ok(canTravelBetween(player,follower.position,obstruction));
  follower.update({x:247,y:201},street,dt,true,2);
  assert.deepEqual(follower.position,{x:215,y:201});
});
