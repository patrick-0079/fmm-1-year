import { canStand, canTravelBetween, findPath, type Geometry, type Point } from "./core.ts";
import type { Facing } from "./costume-frames.ts";

export const COMPANION_GAP = 30;
const angles = [0, Math.PI, Math.PI/2, -Math.PI/2,
  Math.PI/4, Math.PI*3/4, -Math.PI/4, -Math.PI*3/4,
  Math.PI/8, Math.PI*3/8, Math.PI*5/8, Math.PI*7/8,
  -Math.PI/8, -Math.PI*3/8, -Math.PI*5/8, -Math.PI*7/8];
const behindFacing: readonly Point[] = [{x:0,y:-1}, {x:1,y:0}, {x:-1,y:0}, {x:0,y:1}];

/** A local, reachable resting place; never spawn a pet on the player's feet. */
export function companionJoinPoint(player: Point, geometry: Geometry, from = player, facing?: Facing, scale = 1): Point {
  if (!Number.isFinite(player.x) || !Number.isFinite(player.y)) return { ...from };
  const preferred = facing === undefined ? {x:from.x-player.x, y:from.y-player.y} : behindFacing[facing];
  const score = (angle: number) => Math.cos(angle)*preferred.x + Math.sin(angle)*preferred.y;
  const sorted = [...angles].sort((a,b) => score(b)-score(a));
  const fans = facing === undefined ? [sorted] : [sorted.filter(a => score(a) > .1), sorted.filter(a => score(a) <= .1)];
  // Keep short fallback steps available even when larger sprites prefer more space.
  for (const directions of fans) for (const radius of [32*scale, 30*scale, 28*scale, 24*scale, 20*scale, 16, 12]) {
    for (const angle of directions) {
      const at = { x: player.x + Math.cos(angle)*radius, y: player.y + Math.sin(angle)*radius };
      if (canStand(at, geometry.walls, geometry.bounds, geometry.floor, geometry.surfaces) &&
        canTravelBetween(player, at, geometry) && canTravelBetween(from, at, geometry)) return at;
    }
  }
  // Very confined pockets can have no separate safe footpoint. Preserve the
  // existing valid feet until the player walks back into an open space.
  return { ...from };
}

type Footprint = Point & { walked: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.y-b.y);

/** Follow a point one pet-length back along the player's walk, including corners. */
export class CompanionMotion {
  private readonly scale: number;
  position: Point = { x: 0, y: 0 };
  mirrored = false;
  private lastPlayer: Point = { x: 0, y: 0 };
  private heading: Point | null = null;
  private trail: Footprint[] = [];
  private passing: Point | null = null;
  private resting: Point | null = null;
  private detour: Point[] = [];
  private retryIn = 0;

  constructor(scale = 1) {
    this.scale = scale;
  }

  reset(point: Point, player = point) {
    this.position = { ...point };
    this.lastPlayer = { ...player };
    this.trail = [];
    this.heading = this.passing = this.resting = null;
    this.detour = [];
    this.retryIn = 0;
    this.mirrored = false;
  }

  join(player: Point, geometry: Geometry, facing?: Facing) {
    this.reset(companionJoinPoint(player, geometry, player, facing, this.scale), player);
    this.mirrored = player.x < this.position.x;
  }

  private record(player: Point, step: number, geometry: Geometry) {
    const from = this.lastPlayer;
    const direction = { x: (player.x-from.x)/step, y: (player.y-from.y)/step };
    const reversing = this.heading && direction.x*this.heading.x + direction.y*this.heading.y < -.25;
    if (!this.heading || reversing) {
      // At the start of a walk or a U-turn, the older footprints run ahead of
      // the player. Seed only as much space behind the turn as the map allows.
      this.trail = [{ ...from, walked: 0 }];
      for (const gap of [COMPANION_GAP*this.scale, 22*this.scale, 14, 7]) {
        const rear = { x: from.x-direction.x*gap, y: from.y-direction.y*gap };
        if (canTravelBetween(from, rear, geometry)) {
          this.trail.unshift({ ...rear, walked: -gap });
          break;
        }
      }
      this.passing = null;
      this.detour = [];
      this.retryIn = 0;
    }
    this.heading = direction;
    this.resting = null;
    const last = this.trail.at(-1)!;
    const mark = { ...player, walked: last.walked+step };
    const previous = this.trail.at(-2);
    // Keep bends for collision-safe turns and collapse consecutive straight steps.
    if (previous && Math.abs(distance(previous, mark) - (mark.walked-previous.walked)) < .000001)
      this.trail.pop();
    this.trail.push(mark);
    while (this.trail.length > 2 && mark.walked - this.trail[1].walked > 120) this.trail.shift();
    this.lastPlayer = { ...player };
  }

  private rear() {
    const walked = this.trail.at(-1)!.walked - COMPANION_GAP*this.scale;
    let i = this.trail.length-1;
    while (i > 0 && this.trail[i-1].walked > walked) i--;
    const end = this.trail[i];
    if (i === 0) return { target: end, index: 0 };
    const start = this.trail[i-1], progress = (walked-start.walked)/(end.walked-start.walked);
    return { target: { x: start.x+(end.x-start.x)*progress, y: start.y+(end.y-start.y)*progress }, index: i-1 };
  }

  private passPlayer(player: Point, target: Point, geometry: Geometry) {
    const direction = this.heading!, normal = { x: -direction.y, y: direction.x };
    const dx = this.position.x-player.x, dy = this.position.y-player.y;
    const ahead = dx*direction.x+dy*direction.y, lateral = dx*normal.x+dy*normal.y;
    if (this.passing && (distance(this.position, this.passing) < .1 || ahead < -10 ||
        !canTravelBetween(this.position, this.passing, geometry))) this.passing = null;
    if (this.passing) return this.passing;
    if (ahead <= 0 || ahead > 44*this.scale || Math.abs(lateral) >= 28*this.scale || !canTravelBetween(this.position, player, geometry)) return null;
    // Both actors may move during the pass. First clear the lane sideways,
    // then go around the player's shoulder to reach the rear footprint.
    const side = Math.abs(lateral) > 2 ? Math.sign(lateral) : normal.y < 0 ? -1 : 1;
    for (const width of [24, 17]) for (const sign of [side, -side]) {
      const offset = width*this.scale*sign;
      const stride = Math.abs(lateral) < 15 ? ahead : -6;
      const via = { x: player.x+direction.x*stride+normal.x*offset,
        y: player.y+direction.y*stride+normal.y*offset };
      if (distance(this.position, via) > .1 && canTravelBetween(this.position, via, geometry)) {
        this.passing = via;
        return via;
      }
    }
    // A single-file passage has no shoulder. Wait for the player to pass.
    return distance(this.position, target) > 1 ? this.position : null;
  }

  private nextFootstep(target: Point, index: number, geometry: Geometry): Point {
    if (canTravelBetween(this.position, target, geometry)) {
      this.detour = [];
      return target;
    }
    // A direct chord across a bend can hit a wall. Keep its walked corner.
    let next = target;
    for (let i = index; i >= 0; i--) {
      const corner = this.trail[i];
      if (!canTravelBetween(corner, next, geometry)) break;
      if (distance(this.position, corner) > 1 && canTravelBetween(this.position, corner, geometry))
        return corner;
      next = corner;
    }
    while (this.detour.length && distance(this.position, this.detour[0]) < .1) this.detour.shift();
    if (this.detour.length && !canTravelBetween(this.position, this.detour[0], geometry)) this.detour = [];
    if (!this.detour.length && this.retryIn <= 0) {
      // Moving residents can invalidate the recorded corner as well.
      this.detour = findPath(this.position, target, geometry) ?? [];
      this.retryIn = .45;
    }
    return this.detour[0] ?? this.position;
  }

  update(player: Point, geometry: Geometry, dt: number, active: boolean, facing?: Facing) {
    if (!active || !(dt > 0) || !Number.isFinite(player.x) || !Number.isFinite(player.y)) return;
    const delta = distance(player, this.lastPlayer);
    if (delta > 90) { this.join(player, geometry, facing); return; }
    if (delta > .001) this.record(player, delta, geometry);
    this.retryIn -= dt;
    let destination: Point;
    if (this.heading) {
      const { target, index } = this.rear();
      if (distance(this.position, target) < .001) return;
      destination = this.passPlayer(player, target, geometry) ?? this.nextFootstep(target, index, geometry);
    } else {
      if (!this.resting && distance(this.position, player) < 24*this.scale)
        this.resting = companionJoinPoint(player, geometry, this.position, facing, this.scale);
      if (!this.resting) return;
      destination = this.resting;
    }
    const length = distance(this.position, destination);
    if (length < .001) return;
    const dx = destination.x-this.position.x, dy = destination.y-this.position.y;
    const step = Math.min(1, Math.min(dt, .05)*110/length);
    const next = { x: this.position.x+dx*step, y: this.position.y+dy*step };
    if (canTravelBetween(this.position, next, geometry)) {
      this.position = next;
      if (Math.abs(dx) > .01) this.mirrored = dx < 0;
    }
  }
}
