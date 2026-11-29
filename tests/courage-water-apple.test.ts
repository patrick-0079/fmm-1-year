import test from "node:test";
import assert from "node:assert/strict";
import { appleInBasket, applePosition, appleStart, bellStrike } from "../src/courage-apple-track.ts";
import { createWaterAppleGame } from "../src/courage-water-apple-game.ts";

function workshop(id:"courage-sluice"|"courage-apple-run",saved=0) {
  const receipt:string[]=[];
  const game=createWaterAppleGame(id,saved,(move,step)=>receipt.push(move+":"+step),()=>{});
  const drag=(x:number,y:number,toX:number,toY:number)=>{
    game.pointer("down",{x,y});game.pointer("move",{x:toX,y:toY});game.pointer("up",{x:toX,y:toY});
  };
  const key=(value:string)=>game.key(value,false);
  return {game,drag,key,receipt};
}

test("apple contacts both painted tracks and settles behind the near wicker lip in both runs",()=>{
  for (const route of ["basket","bell"] as const) {
    assert.deepEqual(applePosition(route,0),appleStart);
    const upper=applePosition(route,.33),lower=applePosition(route,.62);
    assert.ok(upper.y+7>497 && upper.y+7<501 && lower.y+7>517 && lower.y+7<522);
    const strike=applePosition(route,bellStrike);
    if(route==="bell") assert.ok(Math.hypot(strike.x-1338.6,strike.y-506.5)<8);
    else assert.ok(Math.hypot(strike.x-1338.6,strike.y-506.5)>10);
    for(let i=1;i<=240;i++){
      const a=applePosition(route,(i-1)/240),b=applePosition(route,i/240);
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<3.5,"The toy cannot jump between troughs or endpoints");
    }
    assert.deepEqual(applePosition(route,1),appleInBasket);
    assert.ok(appleInBasket.y-6 < 538 && appleInBasket.y+7 > 538);
  }
});

test("dragging onto the rail, setting the physical fork and pushing are distinct; both endings replay",()=>{
  const {game,drag,receipt}=workshop("courage-apple-run");
  drag(502,201,320,170);drag(153,61,186,61);
  assert.deepEqual(receipt,[]);
  drag(502,201,153,61);
  drag(153,61,187,61);
  assert.deepEqual(receipt,["load:1"]);
  drag(405,168,405,189);drag(153,61,157,61);
  assert.deepEqual(receipt,["load:1"]);
  drag(153,61,184,62);
  assert.deepEqual(receipt,["load:1","basket:2"]);
  game.update!(2.2);
  drag(502,201,153,61);drag(405,168,405,143);drag(153,61,187,62);game.update!(2.2);
  assert.deepEqual(receipt,["load:1","basket:2","load:1","bell:2"]);
});

test("keyboard can carry and place the wooden apple, reload on its rail, choose and push",()=>{
  const {key,receipt}=workshop("courage-apple-run");
  key(" ");key("ArrowLeft");key(" ");
  assert.deepEqual(receipt,[]);
  for(let i=0;i<3;i++)key("ArrowLeft");
  key("Enter");assert.deepEqual(receipt,["load:1"]);
  const restored=workshop("courage-apple-run",1);
  restored.key("Enter");assert.deepEqual(restored.receipt,[]);
  restored.key("ArrowUp");restored.key(" ");assert.deepEqual(restored.receipt,["bell:2"]);
  const replay:string[]=[];
  const openAgain=createWaterAppleGame("courage-apple-run",2,move=>replay.push(move),()=>{},true);
  openAgain.key("ArrowDown",false);openAgain.key(" ",false);
  assert.deepEqual(replay,["basket"]);
});

test("each sluice channel must meet its own socket, followed by sufficient gate travel",()=>{
  const {drag,receipt,game}=workshop("courage-sluice");
  drag(116,87,116,54);drag(240,190,207,200);
  assert.deepEqual(receipt,[]);
  const {drag:turn,receipt:moves,game:water}=workshop("courage-sluice");
  turn(248,195,275,139);assert.deepEqual(moves,["turn:1"]);
  turn(412,98,420,173);assert.deepEqual(moves,["turn:1","turn:2"]);
  turn(116,87,116,77);assert.equal(moves.length,2);
  turn(116,87,116,55);assert.equal(moves.at(-1),"water:3");
  water.update!(3.1);turn(116,87,116,55);assert.equal(moves.length,4);
  game.pointer("cancel",{x:0,y:0});
});

test("an interrupted drag cannot silently seat a half-turned channel",()=>{
  const {game,receipt,key}=workshop("courage-sluice");
  game.pointer("down",{x:248,y:195});game.pointer("move",{x:275,y:139});
  game.pointer("cancel",{x:275,y:139});key("Enter");
  assert.deepEqual(receipt,[]);
});

test("keyboard completes the water channels and can resume at either seated socket",()=>{
  const first=workshop("courage-sluice");
  first.key("Enter");assert.deepEqual(first.receipt,[]);
  for(let i=0;i<5;i++)first.key("ArrowLeft");
  first.key(" ");assert.deepEqual(first.receipt,["turn:1"]);
  const second=workshop("courage-sluice",1);
  for(let i=0;i<5;i++)second.key("ArrowRight");
  second.key(" ");assert.deepEqual(second.receipt,["turn:2"]);
  const gate=workshop("courage-sluice",2);
  gate.key("ArrowUp");gate.key("Enter");assert.deepEqual(gate.receipt,[]);
  gate.key("ArrowUp");gate.key("ArrowUp");gate.key("Enter");assert.deepEqual(gate.receipt,["water:3"]);
});

test("sluice releases once, gives a closing message for either input, and restores that ending on reload",()=>{
  const {game,key,receipt}=workshop("courage-sluice",2);
  for(let i=0;i<3;i++)key("ArrowUp");
  key("Enter");
  assert.deepEqual(receipt,["water:3"]);
  assert.equal(game.finished,false);
  game.update!(2.81,false);
  const restored=workshop("courage-sluice",3).game;
  for(const water of [game,restored]){
    assert.equal(water.finished,true);
    assert.match(water.hint(false),/引水完成/);
    assert.equal(water.hint(false),water.hint(true));
    assert.doesNotMatch(water.hint(true),/按|松手|提起|再玩/);
    water.key("ArrowUp",true);
    assert.equal(water.finished,true,"a held key cannot restart a finished game");
    water.replay();
    assert.equal(water.finished,false);
    assert.match(water.hint(false),/铜横柄/);
  }
  assert.equal(receipt.length,1);
});

test("each apple route ends in the basket and reopening or choosing replay issues no receipts",()=>{
  for(const direction of ["ArrowUp","ArrowDown"]){
    const {game,key,receipt}=workshop("courage-apple-run",1);
    key(direction);key("Enter");
    assert.equal(receipt.length,1);
    assert.equal(game.finished,false);
    game.update!(2.11,false);
    assert.equal(game.finished,true);
    assert.match(game.hint(false),/藤篮/);
    assert.equal(game.hint(false).includes("铜铃"),direction==="ArrowUp");
    const restored=workshop("courage-apple-run",2);
    assert.equal(restored.game.finished,true);
    assert.match(restored.game.hint(true),/木牌/);
    restored.game.replay();
    assert.equal(restored.game.finished,false);
    assert.match(restored.game.hint(true),/拿起木苹果/);
    assert.deepEqual(restored.receipt,[]);
  }
});
