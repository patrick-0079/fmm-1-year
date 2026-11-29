import type { Point } from "./core.ts";

export type AppleRoute = "basket" | "bell";
export const appleStart = { x: 1196, y: 477 };
export const appleInBasket = { x: 1341.6, y: 535.4 };
export const bellStrike = .79;

// Coordinates follow the floor of the two painted troughs. Each Y is the centre
// of the wooden apple, seven pixels above its contact point.
type Key = readonly [time: number, x: number, y: number];
const upperAndLower: Key[] = [
  [0,appleStart.x,appleStart.y],[.33,1256,491.4],[.39,1261.2,493],
  [.445,1266.3,505.3],[.62,1295.4,511.7],[.67,1306.1,513],
];
const tracks: Record<AppleRoute, Key[]> = {
  basket: [...upperAndLower,[.77,1325,518.6],[.85,1338.4,522],[.935,1341.6,535.4]],
  bell: [...upperAndLower,[.735,1324.3,511.2],[bellStrike,1336.3,510.6],
    [.83,1336.9,511.9],[.87,1338.7,516.7],[.935,1341.6,535.4]],
};

export function applePosition(route: AppleRoute, fraction: number): Point {
  const p=Math.max(0,Math.min(1,fraction));
  if (p>=.935) {
    const t=(p-.935)/.065;
    return { x: appleInBasket.x, y: appleInBasket.y-2.2*Math.sin(t*Math.PI)*(1-t) };
  }
  const list=tracks[route];
  const end=list.findIndex(key=>key[0]>=p);
  if (end===0) return {...appleStart};
  const a=list[end-1], b=list[end], t=(p-a[0])/(b[0]-a[0]);
  const falling = b[0]===.445 || b[0]===.935;
  return {x:a[1]+(b[1]-a[1])*t, y:a[2]+(b[2]-a[2])*(falling ? t*t : t)};
}

// Path strings are also used by the close-up. Keep them importable in the
// geometry tests without constructing a browser Path2D at module evaluation.
export const upperFront = "M1177.8 482.6 Q1182 480.5 1185.5 482.2 L1250.5 497.6 Q1252 498 1252.1 500 L1252.2 506.1 L1249.1 509.2 L1178.1 494.1Z";
export const lowerFront = "M1222.5 511.4 L1225 509.3 L1304.5 520.8 L1304.4 531.1 L1300.9 533.8 L1222.7 522.5Z";
export const basketFront = "M1322.65 531 Q1322 534.3 1328.5 536.55 Q1341.2 541.5 1353.75 536.5 Q1358.65 534.4 1360.1 530.9 L1363 552.5 L1354 560 L1326.2 559 L1320.8 550Z";
export const bellPost = "M1318.1 483.7 Q1317.4 481.2 1318.8 479.4 L1321 479.4 L1322.4 485 L1322 543.5 L1318.3 547Z";
