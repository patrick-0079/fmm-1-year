import type { Point, Rect } from "./core.ts";

export type CreekScene = "garden" | "challenge";
type Bend = readonly [x: number, y: number, halfWidth: number];

// The narrower ends are springs among the bank stones. The breaks match
// the bridge deck, so the same banks constrain feet and carry floating leaves.
const reaches: Record<CreekScene, readonly (readonly Bend[])[]> = {
  garden: [
    [[585,156,0],[585,161,9],[587,172,12],[593,195,13],
      [588,213,11],[583,229,12],[587,245,13]],
    [[587,273,13],[593,286,11],[598,300,14],[595,328,12],
      [589,342,13],[585,350,10],[585,356,0]],
  ],
  challenge: [
    [[1096,241,4],[1105,253,22],[1104,272,30],[1084,292,33],
      [1050,311,39],[1031,325,37],[1040,350,35],[1050,376,35],
      [1057,404,37],[1031,425,42],[998,443,50],[965,455,47],
      [945,470,43],[925,488,41],[914,506,43]],
    [[914,564,46],[911,581,43],[904,604,43],[908,620,61],
      [904,632,62],[881,644,68],[860,650,59],[840,667,65],[810,685,54],
      [805,699,57],[795,717,65],[811,730,66],[852,741,56],
      [889,751,54],[903,765,42],[914,778,34],[906,790,31],
      [880,801,24],[872,807,8],[870,810,2]],
  ],
};
const decks: Record<CreekScene, Rect> = {
  garden: { x: 557, y: 245, w: 70, h: 28 },
  challenge: { x: 831, y: 506, w: 166, h: 58 },
};

export interface CreekRow { x: number; y: number; halfWidth: number }
function rows(bends: readonly Bend[]): CreekRow[] {
  return bends.flatMap(([xa, ya, wa], index) => {
    const next = bends[index + 1];
    if (!next) return [{ x: xa, y: ya, halfWidth: wa }];
    const [xb, yb, wb] = next;
    const count = Math.ceil((yb - ya) / 3);
    return Array.from({ length: count }, (_, step) => {
      const t = step / count;
      const ease = t * t * (3 - 2 * t);
      return { x: xa + (xb - xa) * ease, y: ya + (yb - ya) * t, halfWidth: wa + (wb - wa) * (index === 0 ? Math.sin(t * Math.PI / 2) : ease) };
    });
  });
}

/** Return the same shore for the painting, collision, and water animation. */
export function creekOutline(reach: CreekRow[], width = 1): Point[] {
  return [
    ...reach.map(({x,y,halfWidth}) => ({x:x-halfWidth*width,y})),
    ...reach.slice().reverse().map(({x,y,halfWidth}) => ({x:x+halfWidth*width,y})),
  ];
}

function makeCreek(scene: CreekScene) {
  const [head, tail] = reaches[scene].map(rows);
  return { head, tail, upper: creekOutline(head), lower: creekOutline(tail), bridge: decks[scene] };
}
export const creeks = { garden: makeCreek("garden"), challenge: makeCreek("challenge") };
export type Creek = (typeof creeks)[CreekScene];

export function creekRowAt(rows: CreekRow[], y: number) {
  const next = rows.findIndex(row => row.y >= y);
  if (next <= 0) return next === 0 ? rows[0] : rows[rows.length - 1];
  const a = rows[next - 1], b = rows[next];
  const t = (y - a.y) / (b.y - a.y);
  return { y, x: a.x + (b.x - a.x) * t, halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t };
}
