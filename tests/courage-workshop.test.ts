import assert from "node:assert/strict";
import test from "node:test";
import { flowerGame, birdGame } from "../src/courage-flower-bird-game.ts";
import { theaterGame } from "../src/courage-theater-game.ts";

const paint = () => {};
test("the blossom must actually be carried to the support, including after an interrupted drag", () => {
  const receipts:number[]=[];
  const flower=flowerGame(0,paint,n=>receipts.push(n));
  const start={x:389,y:169}, nearCane={x:275,y:86};
  for(const wrong of [{x:220,y:260},{x:100,y:74},{x:267,y:222}]) {
    flower.pointer("down",start);flower.pointer("move",nearCane);flower.pointer("up",wrong);
    assert.deepEqual(receipts,[]);
  }
  flower.pointer("down",start);flower.pointer("move",nearCane);flower.pointer("cancel",nearCane);
  flower.pointer("up",nearCane);
  assert.deepEqual(receipts,[]);
  // A grip along the lower edge of the blossom keeps its offset throughout the drag.
  flower.pointer("down",{x:start.x+20,y:start.y+16});flower.pointer("up",{x:nearCane.x+20,y:nearCane.y+16});
  assert.deepEqual(receipts,[1]);
});

test("the feeder gives a keyboard direction and announces when the loop can be hung", () => {
  let hung=0;
  const birds=birdGame(0,paint,()=>hung++);
  assert.equal(birds.update?.(.1,false),false);
  birds.key(" ",false);
  assert.match(birds.hint(true),/右上/);
  for(let i=0;i<16;i++)birds.key("ArrowRight",false);
  assert.match(birds.hint(true),/在上方/);
  for(let i=0;i<5;i++)birds.key("ArrowUp",false);
  assert.match(birds.hint(true),/对准/);
  birds.key(" ",false);
  assert.equal(hung,1);
  assert.equal(birds.update?.(.1,true),false);
  assert.equal(birds.update?.(.1,false),true);
});

test("the flower needs a supported stem and a cord pulled round both sides of the cane", () => {
  const receipts:number[] = [];
  const flower = flowerGame(0,paint,step=>receipts.push(step));
  flower.pointer("down",{x:389,y:169});
  flower.pointer("up",{x:430,y:105});
  assert.deepEqual(receipts,[]);
  for(let i=0;i<8;i++)flower.key("ArrowLeft",false);
  assert.deepEqual(receipts,[1]);
  flower.pointer("down",{x:147,y:207});
  flower.pointer("move",{x:294,y:148});
  flower.pointer("cancel",{x:0,y:0});
  flower.pointer("up",{x:290,y:133});
  assert.deepEqual(receipts,[1]);
  const resumed=flowerGame(1,paint,step=>receipts.push(step));
  for(const key of ["ArrowRight","ArrowLeft","ArrowRight"])resumed.key(key,false);
  assert.deepEqual(receipts,[1,2]);
});
test("dropping the feeder on the lawn leaves it available until the loop reaches the hook",()=>{
  let count=0;
  const birds=birdGame(0,paint,()=>{count++;});
  birds.pointer("down",{x:88,y:170}); birds.pointer("up",{x:160,y:150});
  assert.equal(count,0);
  birds.pointer("down",{x:88,y:170}); birds.pointer("up",{x:385,y:86});
  assert.equal(count,1);
});
test("shadow puppets follow the crank, rewind, and hold their flowering frame while the control stays pressed",()=>{
  let blooms=0;
  const theater=theaterGame(false,true,paint,()=>{blooms++;});
  theater.pointer("down",{x:417,y:155});
  theater.pointer("move",{x:457,y:155});
  assert.equal(blooms,0);
  for(let i=0;i<18;i++)theater.key("ArrowRight",true);
  for(let i=0;i<8;i++)theater.key("ArrowLeft",true);
  for(let i=0;i<13;i++)theater.key("ArrowRight",true);
  assert.equal(blooms,0);
  for(let i=0;i<32;i++)theater.key("ArrowRight",true);
  assert.equal(blooms,1);
  assert.match(theater.hint(true),/幕上的花开了/);
  theater.key("ArrowRight",false);
  assert.doesNotMatch(theater.hint(true),/幕上的花开了/);
});

test("completed flower, birds and theater reopen at their endings and keep replay separate",()=>{
  const receipts:number[]=[];
  const flower=flowerGame(2,paint,n=>receipts.push(n));
  assert.equal(flower.finished,true);
  flower.replay();
  assert.equal(flower.finished,true);
  assert.deepEqual(receipts,[]);
  const waiting=birdGame(1,paint,()=>assert.fail("reading the stump directions must not complete the event"));
  assert.equal(waiting.finished,false);
  assert.match(waiting.hint(false),/矮树墩/);
  let visits=0;
  const birds=birdGame(2,paint,()=>visits++);
  assert.equal(birds.finished,true);
  assert.equal(visits,0);
  birds.replay();
  assert.equal(visits,1);
  const theater=theaterGame(true,false,paint,()=>assert.fail("starting another show is not a completion"));
  assert.equal(theater.finished,true);
  theater.replay();
  assert.equal(theater.finished,false);
});
