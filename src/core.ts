import { canStand, canTravelBetween } from "./collision.ts";
import { rainbowIds } from "./rainbow-flowers.ts";
import { readCourageDiscoveries, type CourageDiscoveryState } from "./courage-discovery-state.ts";
import { readEchoMemory, type EchoMemory } from "./echoes.ts";
import { readAstrolabe, type AstrolabeState } from "./astrolabe.ts";
import { readFoxMemory, type FoxMemory } from "./fox-memory.ts";
import { readAchievementMemory, type AchievementMemory } from "./achievements.ts";
import { readResidentStory, type ResidentStory } from "./resident-story.ts";
import { readTownKeepsakes, type TownKeepsakes } from "./town-keepsakes.ts";
import { producers } from "./content.ts";
import { ARCADES } from "./town-data.ts";
import type { GameId } from "./arcade-engines.ts";
import type { Facing } from "./equipment.ts";

export {
  canStand,
  canTravelBetween,
  crossedHazard,
  obstacleContainsFoot,
  polygonContains,
  PLAYER_RADIUS,
  touchingHazard,
} from "./collision.ts";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}
export type Obstacle = (Rect | { points: Point[] }) & {
  label?: string;
  /** This actor yields when a player resumes or arrives at its current mark. */
  yieldsOnArrival?: boolean;
  /** Nearby landing for an older save inside this obstacle's footprint. */
  resumeAt?: Point;
};
export interface Geometry {
  bounds: Rect;
  walls: Obstacle[];
  floor?: Point[];
  /** Union of paved surfaces; absent for maps whose lawns are walkable. */
  surfaces?: Point[][];
}
export function canArriveAt(point: Point, map: Geometry): boolean {
  return canStand(point, map.walls.filter(wall => !wall.yieldsOnArrival), map.bounds, map.floor, map.surfaces);
}
export interface Hazard {
  id: string;
  title: string;
  kind: "ribbon" | "stone" | "mist" | "wind";
  x: number;
  y: number;
  radius: number;
}
export interface Checkpoint {
  id: string;
  title: string;
  x: number;
  y: number;
}
export type GardenTape = "missing" | "carried" | "inserted";
export interface Progress {
  /** Assigned on reset so stale tabs can never restore receipts into the next adventure. */
  generation?: string;
  achievements: AchievementMemory;
  visited: string[];
  completed: string[];
  muted: boolean;
  sound: boolean;
  bassSound: boolean;
  bgm: boolean;
  volume: number;
  bedNoteUnlocked: boolean;
  bassSongPlayed: boolean;
  gardenTape: GardenTape;
  roomFox: FoxMemory;
  residents: ResidentStory;
  townKeepsakes: TownKeepsakes;
  decoratorMet: boolean;
  rabbitIntroduced: boolean;
  echoes: EchoMemory;
  astrolabe: AstrolabeState;
  rainbowFlowers: string[];
  courageDiscoveries: CourageDiscoveryState;
  creditStars: string[];
  arcadeBests: Partial<Record<GameId, number>>;
}
export const SAVE_KEY = "nemu-anniversary-v1";
export const PLAYER_SPEED = 78;
export const GAME_IDS = [
  "cake",
  "gifts",
  "balloons",
  "fireworks",
  "courage",
] as const;
export const EVENT_IDS = [
  ...GAME_IDS,
  "letters",
  "album",
  "danmaku",
  "bili",
];

export function readProgress(raw: string | null): Progress {
  const clean: Progress = {
    achievements: readAchievementMemory(),
    visited: [],
    completed: [],
    muted: false,
    sound: true,
    bassSound: true,
    bgm: true,
    volume: 0.45,
    bedNoteUnlocked: false,
    bassSongPlayed: false,
    gardenTape: "missing",
    roomFox: readFoxMemory(),
    residents: readResidentStory(),
    townKeepsakes: readTownKeepsakes(undefined),
    decoratorMet: false,
    rabbitIntroduced: false,
    echoes: readEchoMemory(),
    astrolabe: readAstrolabe(),
    rainbowFlowers: [],
    courageDiscoveries: {},
    creditStars: [],
    arcadeBests: {},
  };
  if (!raw) return clean;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return clean;
    const p = data as Partial<Progress>;
    const valid = (list: unknown, allowed: readonly string[]) =>
      Array.isArray(list)
        ? [
            ...new Set(
              list.filter(
                (x): x is string =>
                  typeof x === "string" && allowed.includes(x),
              ),
            ),
          ]
        : [];
    return {
      ...(typeof p.generation === "string" && p.generation ? {generation: p.generation} : {}),
      achievements: readAchievementMemory(p.achievements, true),
      visited: valid(p.visited, EVENT_IDS),
      completed: valid(p.completed, GAME_IDS),
      muted: p.muted === true,
      sound: p.sound === true,
      bassSound: p.bassSound !== false,
      bedNoteUnlocked: p.bedNoteUnlocked === true,
      bassSongPlayed: p.bassSongPlayed === true,
      gardenTape: p.gardenTape === "carried" || p.gardenTape === "inserted" ? p.gardenTape : "missing",
      roomFox: readFoxMemory(p.roomFox),
      residents: readResidentStory(p.residents ?? {}),
      townKeepsakes: readTownKeepsakes(p.townKeepsakes),
      decoratorMet: p.decoratorMet === true,
      rabbitIntroduced: p.decoratorMet === true && p.rabbitIntroduced === true,
      echoes: readEchoMemory(p.echoes),
      astrolabe: readAstrolabe(p.astrolabe),
      courageDiscoveries: readCourageDiscoveries(p.courageDiscoveries),
      rainbowFlowers: valid(Array.isArray(p.rainbowFlowers)
        ? p.rainbowFlowers.map(id => id === "prism-poppy" ? "prism-calendula" : id)
        : [], rainbowIds),
      creditStars: valid(p.creditStars, producers.map(p => p.id)),
      arcadeBests: Object.fromEntries(Object.entries(p.arcadeBests ?? {}).filter(([id, score]) =>
        Object.hasOwn(ARCADES, id) && Number.isSafeInteger(score) && score > 0)),
      bgm: typeof p.bgm === "boolean" ? p.bgm : p.sound === true,
      volume:
        typeof p.volume === "number" && Number.isFinite(p.volume)
          ? Math.max(0, Math.min(1, p.volume))
          : 0.45,
    };
  } catch {
    return clean;
  }
}
const clampedDelta = (delta: number) => Math.min(Math.max(delta, 0), 0.05);

export function facingFromMovement(current: Facing, dx: number, dy: number): Facing {
  const x = Math.abs(dx), y = Math.abs(dy);
  if (!x && !y) return current;
  const side = dx < 0 ? 1 : 2, vertical = dy < 0 ? 3 : 0;
  // Near a diagonal, keep facing the same way until the other axis clearly leads.
  const turnRatio = 1.18;
  if ((current === side && y <= x * turnRatio) ||
      (current === vertical && x <= y * turnRatio)) return current;
  return x > y ? side : vertical;
}

export function movePlayer(
  point: Point,
  input: Point,
  delta: number,
  walls: Obstacle[],
  bounds: Rect,
  floor?: Point[],
  surfaces?: Point[][],
): Point {
  const length = Math.hypot(input.x, input.y);
  if (!length) return { ...point };
  const distance = PLAYER_SPEED * clampedDelta(delta),
    steps = Math.max(1, Math.ceil(distance / 2));
  const dx = ((input.x / length) * distance) / steps,
    dy = ((input.y / length) * distance) / steps;
  const geometry = { walls, bounds, floor, surfaces };
  let next = { ...point };
  for (let i = 0; i < steps; i++) {
    const target = { x: next.x + dx, y: next.y + dy };
    if (canTravelBetween(next, target, geometry)) {
      next = target;
      continue;
    }
    if (!dx || !dy) break;
    // At a corner, keep a free axis for sliding. In a narrow diagonal
    // passage the combined motion above may be the only legal one.
    const horizontal = { x: target.x, y: next.y };
    if (canTravelBetween(next, horizontal, geometry)) next = horizontal;
    const vertical = { x: next.x, y: target.y };
    if (canTravelBetween(next, vertical, geometry)) next = vertical;
  }
  return next;
}
const gridDirections = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, 1], [1, -1], [-1, -1],
] as const;
const localStep = 2, localRadius = 16;

// A ten-pixel foot can fit a lane whose centre misses the eight-pixel lattice.
// Search just the endpoint's neighbourhood at finer resolution when necessary.
function connectOffGrid(
  endpoint: Point,
  join: (p: Point) => number,
  valid: (p: Point) => boolean,
  travel: (a: Point, b: Point) => boolean,
) {
  const width = localRadius * 2 + 1;
  const at = (id: number) => ({
    x: endpoint.x + (id % width - localRadius) * localStep,
    y: endpoint.y + (Math.floor(id / width) - localRadius) * localStep,
  });
  const root = localRadius * width + localRadius;
  const previous = new Int16Array(width * width).fill(-2);
  previous[root] = -1;
  const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i], point = at(id), anchor = join(point);
    if (anchor >= 0) {
      const route: Point[] = [];
      for (let j = id; j !== -1; j = previous[j]) route.push(at(j));
      return { anchor, route };
    }
    for (const [dx, dy] of gridDirections) {
      const x = id % width + dx, y = Math.floor(id / width) + dy;
      if (x < 0 || x >= width || y < 0 || y >= width) continue;
      const next = y * width + x;
      if (previous[next] !== -2) continue;
      const target = at(next);
      if (!valid(target)) previous[next] = -3;
      else if (travel(point, target)) {
        previous[next] = id;
        queue.push(next);
      }
    }
  }
  return null;
}

function shortenPath(start: Point, path: Point[], travel: (a: Point, b: Point) => boolean) {
  const shortened: Point[] = [];
  let from = start;
  for (let first = 0; first < path.length;) {
    // The original adjacent segment is already checked. Skip as many grid points
    // as the same foot collision and trap clearance allow.
    let next = path.length - 1;
    while (next > first && !travel(from, path[next])) next--;
    from = path[next];
    shortened.push(from);
    first = next + 1;
  }
  return shortened;
}

/** Routes and their connecting segments use the same foot collision as keyboard movement. */
export function findPath(
  start: Point,
  goal: Point,
  geometry: Geometry,
  hazards: Hazard[] = [],
): Point[] | null {
  const valid = (point: Point) => canTravelBetween(point, point, geometry, hazards);
  const travel = (a: Point, b: Point) => canTravelBetween(a, b, geometry, hazards);
  if (!valid(start)) return null;
  const goalIsClear = valid(goal);
  if (goalIsClear && travel(start, goal)) return [{ ...goal }];
  const route = gridRoute(start, goal, geometry.bounds, valid, travel, goalIsClear);
  const last = route?.at(-1);
  if (!goalIsClear || (last?.x === goal.x && last.y === goal.y)) return route;

  // A narrow gate can leave a few grid cells on the small side of the gate.
  // Searching from the open street lets the existing off-grid endpoint search
  // connect those cells. Only reverse a path that reaches the exact foot point.
  const back = gridRoute(goal, start, geometry.bounds, valid, travel, true);
  const end = back?.at(-1);
  if (back && end?.x === start.x && end.y === start.y) {
    return [...back.slice(0, -1).reverse(), { ...goal }];
  }
  return route;
}

function gridRoute(
  start: Point, goal: Point, bounds: Rect,
  valid: (point: Point) => boolean, travel: (a: Point, b: Point) => boolean,
  goalIsClear: boolean,
): Point[] | null {
  const step = 8,
    cols = Math.ceil((bounds.x + bounds.w) / step) + 1;
  const rows = Math.ceil((bounds.y + bounds.h) / step) + 1;
  const center = (id: number): Point => ({
    x: (id % cols) * step + 4,
    y: Math.floor(id / cols) * step + 4,
  });
  const directGoal = cols * rows;
  const link = (endpoint: Point, reachable: (id: number) => boolean, shortcut?: Point) =>
    connectOffGrid(endpoint, p => {
      if (shortcut && Math.hypot(p.x - shortcut.x, p.y - shortcut.y) <= step * 2 &&
          travel(p, shortcut)) return directGoal;
      const left = Math.floor((p.x - step / 2) / step);
      const top = Math.floor((p.y - step / 2) / step);
      for (let y = top; y <= top + 1; y++)
        for (let x = left; x <= left + 1; x++) {
          if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
          const id = y * cols + x;
          if (reachable(id) && travel(p, center(id))) return id;
        }
      return -1;
    }, valid, travel);
  const previous = new Int32Array(cols * rows).fill(-2),
    walkable = new Int8Array(cols * rows),
    queue: number[] = [];
  const sx = Math.floor(start.x / step),
    sy = Math.floor(start.y / step);
  for (let y = sy - 3; y <= sy + 3; y++)
    for (let x = sx - 3; x <= sx + 3; x++) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const id = y * cols + x;
      if (travel(start, center(id))) {
        previous[id] = -1;
        queue.push(id);
      }
    }
  let prefix: Point[] = [];
  if (!queue.length) {
    const initial = goalIsClear && link(start, () => true, goal);
    if (!initial) return null;
    prefix = initial.route.reverse().slice(1);
    if (initial.anchor === directGoal) return shortenPath(start, [...prefix, { ...goal }], travel);
    previous[initial.anchor] = -1;
    queue.push(initial.anchor);
  } else {
    const fromStart = (id: number) => {
      const p = center(id);
      return (p.x - start.x) ** 2 + (p.y - start.y) ** 2;
    };
    queue.sort((a,b) => fromStart(a) - fromStart(b));
  }
  let best = queue[0],
    bestDistance = Infinity;
  let suffix: Point[] = [];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i],
      p = center(id),
      distance = Math.hypot(p.x - goal.x, p.y - goal.y);
    if (distance < bestDistance) {
      best = id;
      bestDistance = distance;
    }
    if (
      goalIsClear &&
      distance <= step * Math.SQRT2 &&
      travel(p, goal)
    ) {
      best = id;
      bestDistance = distance;
      suffix = [{ ...goal }];
      break;
    }
    const x = id % cols,
      y = Math.floor(id / cols);
    for (const [dx, dy] of gridDirections) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = ny * cols + nx;
      if (previous[next] !== -2 || walkable[next] < 0) continue;
      const pNext = center(next);
      if (!walkable[next]) walkable[next] = valid(pNext) ? 1 : -1;
      if (walkable[next] > 0 && travel(p, pNext)) {
        previous[next] = id;
        queue.push(next);
      }
    }
  }
  if (goalIsClear && !suffix.length && bestDistance <= 36 && travel(center(best), goal)) {
    suffix = [{ ...goal }];
  }
  if (goalIsClear && !suffix.length &&
      bestDistance <= (localRadius * localStep + step) * Math.SQRT2) {
    const last = link(goal, id => previous[id] !== -2);
    if (last) {
      best = last.anchor;
      suffix = last.route;
    }
  }
  if (!suffix.length && bestDistance > 36) return null;
  const path: Point[] = [];
  for (let id = best; id !== -1; id = previous[id]) path.unshift(center(id));
  return shortenPath(start, [...prefix, ...path, ...suffix], travel);
}
/** Spend the movement budget without snapping through blocked grid corners. */
export function advancePath(
  start: Point,
  path: Point[],
  delta: number,
  geometry: Geometry,
) {
  return advancePathDistance(start, path, PLAYER_SPEED * clampedDelta(delta), geometry);
}

export function advancePathDistance(start: Point, path: Point[], budget: number, geometry: Geometry) {
  const remaining = [...path];
  let point = { ...start };
  while (remaining.length && budget > 1e-6) {
    const target = remaining[0],
      distance = Math.hypot(target.x - point.x, target.y - point.y);
    if (distance < 1e-6) {
      remaining.shift();
      continue;
    }
    const length = Math.min(budget, distance);
    const next = {
      x: point.x + ((target.x - point.x) / distance) * length,
      y: point.y + ((target.y - point.y) / distance) * length,
    };
    if (!canTravelBetween(point, next, geometry))
      return { point, remaining: [], blocked: true };
    point = next;
    budget -= length;
    if (length >= distance - 1e-6) remaining.shift();
  }
  return { point, remaining, blocked: false };
}
export function fitSprite(width: number, height: number, maxEdge = 48) {
  const scale = maxEdge / Math.max(width, height);
  return { width: width * scale, height: height * scale };
}
export function isCakeCut(start: Point, end: Point): boolean {
  return (
    Math.abs(start.x - 0.5) < 0.2 &&
    start.y < 0.36 &&
    Math.abs(end.x - 0.5) < 0.23 &&
    end.y > 0.77 &&
    end.y - start.y > 0.45
  );
}
