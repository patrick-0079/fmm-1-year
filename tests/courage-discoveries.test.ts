import test from "node:test";
import assert from "node:assert/strict";
import { readProgress } from "../src/core.ts";
import { advanceCourageDiscovery, courageDiscoveries, finishedDiscoveries, readCourageDiscoveries } from "../src/courage-discovery-state.ts";
import { mergeCollections } from "../src/shared-collections.ts";

test("only completed garden scenes unfold the card, independently of their play order", () => {
  const state = readCourageDiscoveries(undefined);
  const [flower,birds,theater,water,apple] = courageDiscoveries;
  for (const id of [water,apple,flower,birds]) assert.ok(advanceCourageDiscovery(state,id,1));
  advanceCourageDiscovery(state,water,2);
  assert.deepEqual(finishedDiscoveries(state),[]);
  for (const [id, stage] of [[apple,2],[water,3],[theater,1],[birds,2],[flower,2]] as const) {
    assert.ok(advanceCourageDiscovery(state,id,stage));
    assert.equal(advanceCourageDiscovery(state,id,stage),false);
  }
  assert.deepEqual(finishedDiscoveries(state),courageDiscoveries);
  assert.deepEqual(readProgress(JSON.stringify({courageDiscoveries:state})).courageDiscoveries,state);
});

test("separate windows merge garden steps without undoing an ending or discarding a half-finished event", () => {
  const a=readProgress(null), b=readProgress(null);
  const [flower,birds,theater,water,apple]=courageDiscoveries;
  a.courageDiscoveries = {[flower]:1,[birds]:2,[water]:1,[apple]:1};
  b.courageDiscoveries = {[flower]:2,[water]:2,[theater]:1};
  mergeCollections(a,b,true);
  mergeCollections(b,a);
  assert.deepEqual(a.courageDiscoveries,b.courageDiscoveries);
  assert.equal(b.courageDiscoveries[water],2);
  assert.equal(b.courageDiscoveries[apple],1);
  assert.deepEqual(finishedDiscoveries(b.courageDiscoveries),[flower,birds,theater]);
  assert.equal(advanceCourageDiscovery(b.courageDiscoveries,birds,1),false);
});

test("older saves start with no garden card and malformed entries do not affect other rewards", () => {
  const [flower,birds,theater,water,apple]=courageDiscoveries;
  assert.deepEqual(readProgress('{"completed":["courage"]}').courageDiscoveries,{});
  for (const input of [null,"bad",["courage-sluice"],false]) assert.deepEqual(readCourageDiscoveries(input),{});
  const saved = readProgress(JSON.stringify({completed:["courage"],courageDiscoveries:{
    [flower]:-1,[water]:4,[theater]:.5,[birds]:true,[apple]:2,unknown:1,
  }}));
  assert.deepEqual(saved.courageDiscoveries,{[apple]:2});
  assert.deepEqual(saved.completed,["courage"]);
});
