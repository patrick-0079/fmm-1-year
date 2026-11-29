import type { Point, Rect } from "./core.ts";

export type CreekScene = "garden" | "challenge";
type Bend = readonly [x: number, y: number, halfWidth: number];

// Trace the two visible banks directly on the 1536 × 1024 garden painting.
// The small overlaps with the stones close the wet seams beneath their rims.
function paintedBanks(sections: readonly (readonly [y:number, west:number, east:number])[]): Bend[] {
  const scale=15/16;
  return sections.map(([y,west,east]) => [(west+east)*scale/2,y*scale,(east-west)*scale/2]);
}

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
    paintedBanks([
      [249,1162,1171],[258,1152,1193],[275,1148,1207],[283,1151,1210],
      [295,1154,1204],[307,1142,1190],[318,1122,1177],[328,1104,1167],
      [339,1079,1145],[349,1061,1134],[357,1059,1124],[368,1068,1124],
      [379,1082,1133],[390,1086,1140],[401,1087,1144],[417,1100,1150],
      [431,1096,1152],[445,1083,1146],[454,1064,1136],[464,1032,1127],
      [472,1019,1111],[481,1000,1096],[489,987,1087],[499,970,1063],
      [511,950,1040],[522,937,1025],[539.75,928,1014],
    ]),
    paintedBanks([
      [597,919,1034],[611,921,1015],[624,928,1006],[640,931,1000],
      [652,918,1015],[664,909,1030],[678,891,1024],[690,868,1000],
      [700,861,968],[710,844,955],[721,820,935],[735,814,918],
      [745,795,914],[755,786,911],[764,784,910],[772,787,927],
      [779,799,945],[786,821,970],[794,846,988],[802,866,1002],
      [811,876,1005],[821,896,1005],[832,909,1002],[843,916,993],
      [853,918,964],[861,918,948],[866,919,929],
    ]),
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
