import test from "node:test";
import assert from "node:assert/strict";
import { readProgress, SAVE_KEY } from "../src/core.ts";
import { finishStoredReset, resetStoredProgress, storedProgress, writeProgress } from "../src/progress-storage.ts";
import { loadWorldClock, WORLD_CLOCK_KEY } from "../src/nature-save.ts";
import { addForegroundTime, readClock } from "../src/playtime.ts";
import { emptyInventory, readInventory, starterItems } from "../src/items.ts";
import { readJourney } from "../src/journey.ts";
import { scenes } from "../src/maps.ts";
import { rainbowIds } from "../src/rainbow-flowers.ts";

const unusual = [null, false, 7, "broken", [], {}, ["vine", "vine", "__proto__"], {found: "vine", installed: true}];

function testStorage() {
  const data = new Map<string, string>();
  return {getItem:(key:string) => data.get(key) ?? null, setItem:(key:string, value:string) => { data.set(key,value); },
    removeItem:(key:string) => { data.delete(key); }};
}

test("an unreadable main save can resume from the last completed write and retains the damaged original", () => {
  const storage = testStorage(), valid = '{"completed":["cake"]}';
  writeProgress(storage, valid);
  for (const invalid of ["{", "null", "[]", "false"]) {
    storage.setItem(SAVE_KEY, invalid);
    assert.equal(storedProgress(storage), valid);
    writeProgress(storage,valid);
    assert.equal(storage.getItem(SAVE_KEY + "-damaged"), invalid);
  }
  const fresh = '{"generation":"next","completed":[]}';
  writeProgress(storage,fresh,true);
  assert.equal(storage.getItem(SAVE_KEY + "-damaged"), null);
  storage.setItem(SAVE_KEY,"{");
  assert.equal(storedProgress(storage), fresh);
  storage.removeItem(SAVE_KEY);
  assert.equal(storedProgress(storage), null);
});

test("a damaged legacy save is preserved before the first replacement, also when archiving is refused", () => {
  const storage = testStorage(), corrupt = '{"completed":["cake"],', initial = '{}';
  storage.setItem(SAVE_KEY,corrupt);
  assert.equal(storedProgress(storage),undefined);
  const quota = new DOMException("test quota","QuotaExceededError");
  const rejecting = {...storage,setItem(key:string, value:string) {
    if (key.endsWith("-damaged")) throw quota;
    storage.setItem(key,value);
  }};
  assert.throws(()=>writeProgress(rejecting,initial),quota);
  assert.equal(storage.getItem(SAVE_KEY),corrupt);
  writeProgress(storage,initial);
  assert.equal(storage.getItem(SAVE_KEY+"-damaged"),corrupt);
  storage.setItem(SAVE_KEY,"{" + "x".repeat(8192));
  writeProgress(rejecting,initial);
  assert.equal(storage.getItem(SAVE_KEY),initial);
});

test("the optional backup yields space to the main save and survives a failed quota retry", () => {
  const storage=testStorage(), first='{"completed":["cake"]}', next='{"completed":["cake","gifts"]}';
  writeProgress(storage,first);
  const quota = new DOMException("test quota","QuotaExceededError");
  const rejecting = {...storage,setItem(key:string, value:string) {
    if (key===SAVE_KEY) throw quota;
    storage.setItem(key,value);
  }};
  assert.throws(()=>writeProgress(rejecting,next),quota);
  assert.equal(storage.getItem(SAVE_KEY),first);
  assert.equal(storage.getItem(SAVE_KEY+"-backup"),first);
  const limited = {...storage,setItem(key:string,value:string) {
    if (key.endsWith("-backup") || (key===SAVE_KEY && storage.getItem(SAVE_KEY+"-backup") !== null)) throw quota;
    storage.setItem(key,value);
  }};
  writeProgress(limited,next);
  assert.equal(storedProgress(storage),next);
});

test("an invalid wardrobe root recovers only genuine legacy flower receipts", () => {
  for (const invalid of ["{","[]","null"]) {
    assert.equal(readInventory(invalid,'{"wearing":true}').equipped.head,"wreath");
    for (const flower of ["3", true, [1]]) assert.ok(!readInventory(invalid,JSON.stringify({flower})).owned.includes("wreath"));
  }
});

test("a refused reset leaves the prior adventure intact, and an interrupted committed reset finishes on startup", () => {
  const next={...readProgress(null),generation:"next-game",volume:.65};
  const auxiliary=["fufu-journey-v1","fufu-souvenirs-v1","fufu-garden-bag-v1","fufu-town-talked-v1",
    "fufu-world-clock-v2","fufu-world-clock-v1","fufu-foreground-play-v1","fufu-active-play-v1"];
  for (const stop of [SAVE_KEY,...auxiliary]) {
    const store=testStorage(), old='{"completed":["cake"],"generation":"old-game"}';
    writeProgress(store,old);
    auxiliary.forEach(key=>store.setItem(key,"old record"));
    const fail = new DOMException("simulated write failure","QuotaExceededError");
    const unstable={...store,setItem(key:string,value:string) {
      if (key===stop) throw fail;
      store.setItem(key,value);
    },removeItem(key:string) {
      if (key===stop) throw fail;
      store.removeItem(key);
    }};
    assert.throws(()=>resetStoredProgress(unstable,next),fail);
    if (stop===SAVE_KEY) {
      assert.equal(storedProgress(store),old);
      assert.ok(auxiliary.every(key=>store.getItem(key)==="old record"));
    } else {
      finishStoredReset(store,store.getItem(SAVE_KEY));
      assert.deepEqual(readProgress(storedProgress(store) ?? null),next);
      assert.ok(auxiliary.every(key=>store.getItem(key)===null));
      assert.deepEqual(readProgress(store.getItem(SAVE_KEY+"-backup")),next);
    }
  }
});

test("even finite clock shifts must still represent personal time at millisecond resolution", () => {
  const now=Date.now(), storage=testStorage();
  for (const key of [WORLD_CLOCK_KEY, "fufu-world-clock-v1"]) {
    storage.removeItem(WORLD_CLOCK_KEY);
    storage.setItem(key,JSON.stringify({origin:now,shift:1e300}));
    assert.deepEqual(loadWorldClock(storage,now),{origin:now,shift:0});
  }
  storage.setItem(WORLD_CLOCK_KEY,JSON.stringify({origin:now,shift:180.25}));
  assert.deepEqual(loadWorldClock(storage,now),{origin:now,shift:180.25});
});

test("a future sampling timestamp cannot freeze earned foreground time or imply a reset", () => {
  const now = Date.now();
  const clock = readClock(JSON.stringify({milliseconds:15000, through:now+86400000,epoch:"current"}),now);
  assert.deepEqual(clock,{milliseconds:15000,through:0,epoch:"current"});
  assert.deepEqual(addForegroundTime(clock,now,now+1000),{milliseconds:16000,through:now+1000,epoch:"current"});
});

test("malformed nested quest records never erase independent earned progress", () => {
  for (const key of ["roomFox", "residents", "echoes", "astrolabe", "arcadeBests"])
    for (const value of unusual) {
      const result = readProgress(JSON.stringify({
        completed: ["cake", "cake"], creditStars: ["star-rabe", "star-rabe"],
        rainbowFlowers: [rainbowIds[0]], [key]: value,
      }));
      assert.deepEqual(result.completed, ["cake"], `${key}: ${JSON.stringify(value)}`);
      assert.deepEqual(result.creditStars, ["star-rabe"]);
      assert.deepEqual(result.rainbowFlowers, [rainbowIds[0]]);
      assert.ok(Number.isFinite(result.volume));
    }
});

test("inventory rejects prototype names, duplicate IDs and wrong equipment slots", () => {
  const inventory = readInventory(JSON.stringify({
    owned: ["petCat", "petCat", "wreath", "constructor", "__proto__", null, {}, ["petCat"]],
    equipped: {head: "petCat", pet: "wreath", shoes: "constructor", body: {id: "wreath"}},
    bouquet: "yes",
  }));
  assert.deepEqual(inventory.owned, [...starterItems, "petCat", "wreath"]);
  assert.deepEqual(inventory.equipped, emptyInventory().equipped);
  assert.equal(inventory.bouquet, false);
  for (const value of unusual) {
    const restored = readInventory(JSON.stringify({owned: ["petCat"], equipped: value}));
    assert.deepEqual(restored.owned, [...starterItems, "petCat"]);
    assert.deepEqual(restored.equipped, emptyInventory().equipped);
  }
});

test("a complete old quest survives duplicate records without duplicate rewards or fabricated rings", () => {
  const result = readProgress(JSON.stringify({
    astrolabe: {found: ["brass", "star", "vine", "star", "unknown"], installed: true,
      turns: [0, 0, 0], mirrors: ["\\", "/"]},
    echoes: {found: ["star", "leaf", "bell", "star"], played: 3, listened: true},
    residents: {postDelivered: true, postReadRevision: 1, guardianInvited: true},
  }));
  assert.deepEqual(result.astrolabe.found, ["vine", "star", "brass"]);
  assert.deepEqual(result.astrolabe.mirrors, ["\\", "/"]);
  assert.deepEqual(result.echoes.found, ["leaf", "bell", "star"]);
  assert.equal(result.echoes.listened, true);
  assert.equal(result.residents.postReadRevision, 1);
  assert.deepEqual(readProgress(JSON.stringify(result)), result);
});

test("all six maps recover an invalid saved coordinate to a safe spawn", () => {
  for (const [scene, map] of Object.entries(scenes)) {
    const savedAt = Date.now();
    const recovered = readJourney(JSON.stringify({scene, x: -1e100, y: 1e100, savedAt}), rainbowIds);
    assert.deepEqual(recovered, {scene, ...map.spawn, savedAt});
  }
  for (const scene of ["__proto__", "constructor", "toString", ["room"], {}])
    assert.equal(readJourney(JSON.stringify({scene, x: 300, y: 300, savedAt: Date.now()}), rainbowIds), null);
});
