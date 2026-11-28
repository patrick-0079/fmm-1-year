import test from "node:test";
import assert from "node:assert/strict";
import { CampEncounters, campEncounterIds } from "../src/camp-encounters.ts";
import { CampGuest } from "../src/camp-guest.ts";
import { campSeat } from "../src/meadow-ground.ts";
import { readResidentStory } from "../src/resident-story.ts";
import { benchRest } from "../src/rest.ts";

const sit = () => benchRest("meadow", campSeat, { x: 247, y: 184 });

test("debug selections replay without consuming natural chances or visitor weights", () => {
  let rolls = 0;
  const visits = new CampEncounters(() => { rolls++; return 0; }), seat = sit();
  const recorded: string[] = [];
  for (const id of [...campEncounterIds, "marshmallow"] as const) {
    visits.preview(id, seat, false);
    assert.deepEqual(visits.current, {id, phase:"arrival", elapsed:0});
    visits.tick(1.7, seat, false);
    assert.ok(visits.respond(id => recorded.push(id)));
  }
  visits.preview("jelly", seat, true);
  assert.equal(visits.current, null);
  visits.tick(0, seat, false);
  assert.equal(visits.current?.id, "jelly");
  for (const dt of [1.6, 6, 2]) visits.tick(dt, seat, false);
  assert.equal(rolls, 0);
  visits.tick(3, seat, false);
  assert.equal(visits.current?.id, "bird");
  assert.equal(rolls, 3);
  assert.deepEqual(recorded, []);
  visits.tick(1.7, seat, false);
  assert.ok(visits.respond(id => recorded.push(id)));
  assert.deepEqual(recorded, ["bird"]);
});

test("the bird arrives, offers six seconds to respond, then naturally leaves through the passive frames", () => {
  const visits = new CampEncounters(() => 0), seat = sit();
  const tick = (dt: number) => visits.tick(dt, seat, false);
  tick(2.99);
  assert.equal(visits.current, null);
  tick(.02);
  assert.deepEqual([visits.current?.id, visits.current?.phase], ["bird", "arrival"]);
  assert.equal(visits.respond(), false);
  for (let frame = 0; frame < 4; frame++) {
    assert.equal(visits.frame(false), frame);
    assert.equal(visits.frame(true), 3);
    tick(.4);
  }
  assert.equal(visits.current?.phase, "waiting");
  tick(5.98);
  assert.equal(visits.frame(false), 3);
  tick(.02);
  assert.equal(visits.current?.phase, "passive");
  assert.equal(visits.respond(), false);
  for (let frame = 4; frame < 8; frame++) {
    assert.equal(visits.frame(false), frame);
    assert.equal(visits.frame(true), 5);
    tick(.5);
  }
  assert.equal(visits.current, null);
  tick(2.98);
  assert.equal(visits.current, null);
  tick(.02);
  assert.equal(visits.current?.id, "butterfly");
});

test("responding at the end of the invitation plays one active sequence and holds still while covered", () => {
  const visits = new CampEncounters(() => 0), seat = sit();
  visits.tick(3 + 1.6 + 5.99, seat, false);
  assert.equal(visits.current?.phase, "waiting");
  assert.ok(visits.respond());
  assert.equal(visits.respond(), false);
  visits.tick(.1, seat, false);
  for (let frame = 8; frame < 16; frame++) {
    assert.equal(visits.frame(false), frame);
    assert.equal(visits.frame(true), 12);
    const elapsed = visits.current?.elapsed;
    visits.tick(0, seat, false);
    assert.equal(visits.current?.elapsed, elapsed);
    visits.tick(.4, seat, false);
  }
  assert.equal(visits.current, null);
});

test("natural visitors gain weight each time another arrives, even across separate sittings", () => {
  function thirdVisitor(ticket: number) {
    const rolls = [0, 0, 0, 0, 0, 0, 0, 0, ticket];
    const visits = new CampEncounters(() => rolls.shift()!);
    const order = [];
    for (let i = 0; i < 3; i++) {
      const seat = sit();
      visits.tick(2.9, seat, false);
      assert.equal(visits.current, null);
      visits.tick(.11, seat, false);
      order.push(visits.current!.id);
      visits.tick(0, null, false);
    }
    assert.deepEqual(order.slice(0, 2), ["bird", "butterfly"]);
    return order[2];
  }
  // After bird and butterfly, the previous visitor has zero chance, bird has
  // 1/36 and each of the other five has grown from 1/7 to 1/6 and then 7/36.
  assert.equal(thirdVisitor(1 / 36 - .00001), "bird");
  assert.equal(thirdVisitor(1 / 36 + .00001), "jelly");
  assert.equal(thirdVisitor(8 / 36 - .00001), "jelly");
  assert.equal(thirdVisitor(8 / 36 + .00001), "marshmallow");
  assert.equal(thirdVisitor(.99999), "cloudWhale");
});

test("each idle attempt draws its own three-to-seven-second interval and uses a strict 79 percent chance", () => {
  const rolls = [0, .79, .99975, .789999, 0];
  let calls = 0;
  const visits = new CampEncounters(() => rolls[calls++] ?? .99), seat = sit();
  visits.tick(2.99, seat, false);
  visits.tick(0, seat, false);
  assert.equal(calls, 1);
  visits.tick(.011, seat, false);
  assert.equal(calls, 3);
  assert.equal(visits.current, null);
  visits.tick(6.996, seat, false);
  assert.equal(calls, 3);
  visits.tick(.005, seat, false);
  assert.equal(calls, 5);
  assert.equal(visits.current?.id, "bird");
  visits.tick(9.59, seat, false);
  assert.equal(visits.current?.phase, "passive");
  assert.equal(calls, 5, "no rolls accumulated during the visit");
  visits.tick(.02, seat, false);
  assert.equal(visits.current, null);
  assert.equal(calls, 6);
});

test("the 28-second roll can win and Patrick hides and freezes its invitation until the letter lands", () => {
  const story = readResidentStory();
  const world = { scene: "meadow" as const, restState: sit(), paused: false };
  const guest = new CampGuest(world, () => story, () => {});
  const rolls = [.999, .8, .999, .8, .999, .8, .999, .2, 0];
  const visits = new CampEncounters(() => rolls.shift() ?? 0);
  const tick = (dt: number, time: number) => {
    guest.tick(dt, time);
    visits.tick(world.paused ? 0 : dt, world.restState, guest.reservesCamp());
  };
  tick(0, 0);
  for (const t of [7, 14, 21, 28]) tick(7, t);
  assert.equal(visits.current?.phase, "arrival");
  tick(1.9, 29.9);
  assert.equal(visits.current?.phase, "waiting");
  assert.equal(guest.reservesCamp(), false);
  const before = {...visits.current};
  tick(.016, 30.1);
  assert.ok(story.patrickArrived);
  assert.ok(guest.reservesCamp());
  assert.equal(visits.current, null);
  assert.equal(visits.respond(), false);
  tick(2, 32.1);
  assert.equal(guest.letterOnGround, false);
  tick(.21, 32.31);
  assert.ok(guest.letterOnGround);
  assert.equal(guest.reservesCamp(), false);
  assert.deepEqual(visits.current, before);
  assert.ok(visits.respond());
  assert.ok(guest.letterOnGround);
});

test("standing during any part of a visit clears it immediately, including Patrick's reserved window", () => {
  for (const phase of ["arrival", "waiting", "passive", "active", "story"]) {
    const visits = new CampEncounters(() => 0), seat = sit();
    visits.tick(3, seat, false);
    if (phase !== "arrival") visits.tick(1.6, seat, false);
    if (phase === "passive") visits.tick(6, seat, false);
    if (phase === "active") assert.ok(visits.respond());
    if (phase === "story") visits.tick(0, seat, true);
    else assert.equal(visits.current?.phase, phase);
    visits.reset();
    assert.equal(visits.current, null);
    assert.equal(visits.respond(), false);
    visits.tick(2.9, sit(), false);
    assert.equal(visits.current, null);
  }
});
