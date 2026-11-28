import type { BaseSceneId } from "./maps";
import { townGates, southStreetLamp } from "./gate-layout.ts";
import { blockBoard, flightRings, rabbitPlatforms, wishPairs } from "./town-attraction-layout.ts";
export interface Light {
  x: number;
  y: number;
  radius: number;
  color: string;
  window?: boolean;
}
const warm = (x: number, y: number, radius = 48): Light => ({
  x,
  y,
  radius,
  color: "#ffc36b",
});
export const sceneLights: Record<BaseSceneId, Light[]> = {
  meadow: [], // Moonlight is painted into the map; the campfire has its own glow.
  ruins: [], // The chambers are lit by their own crystals.
  room: [
    warm(558, 76, 70),
    warm(45, 158, 72),
    { x: 300, y: 40, radius: 95, color: "#9ab9ef", window: true },
  ],
  garden: [
    [351, 142],
    [538, 142],
    [387, 253],
    [514, 253],
    [384, 391],
    [515, 391],
    [360, 510],
    [541, 510],
    [205, 415],
    [658, 442],
    [749, 461],
    [648, 306],
    [768, 315],
    [189, 250],
    [144, 231],
    [414, 83],
    [477, 83],
  ].map(([x, y]) => warm(x, y, 52)),
  challenge: [
    [383, 499, 38], [517, 499, 38],
    [67, 164, 25], [5, 358, 24], [214, 499, 25],
    [834, 215, 25], [887, 276, 23], [893, 349, 25],
  ].map(([x, y, r]) => warm(x, y, r)),
  town: [
    [450, 222],
    [522, 272],
    [580, 359],
    [700, 332],
    [883, 268],
    [936, 316],
    [974, 490],
    [1170, 476],
    [1126, 576],
    [583, 514],
    [470, 660],
    [445, 758],
    [585, 892],
    [977, 887],
    [1275, 222],
    [1398, 230],
    [1343, 850],
    [1267, 745],
    [777, 209],
    [310, 191],
    [1177, 347],
    [221, 545],
    [861, 709],
    [1333, 771],
    [625, 565],
  ]
    .map(([x, y]) => warm(x, y, 90))
    .concat([
      warm(794, 428, 125),
      warm(628, 375, 70),
      warm(1204, 409, 70),
      warm(1284, 845, 85),
      warm(1393,54,43), warm(1464,54,43),
      warm(rabbitPlatforms[1].x + 4, rabbitPlatforms[1].y - 19, 22),
      warm(blockBoard.x - 44, blockBoard.y - 30, 15),
      warm(flightRings[1].x, flightRings[1].y - 92, 16),
      warm(flightRings[0].x - 11, flightRings[0].y - 47, 13),
      warm((wishPairs[1].left.x + wishPairs[1].right.x) / 2, wishPairs[1].left.y - 4, 15),
    ]),
};
for (const g of townGates) {
  if (g.kind==="wicket")
    sceneLights[g.scene].push(g.scene==="town" ? warm(southStreetLamp.x,southStreetLamp.lightY,40) : warm(515,515,32));
  if (g.kind==="bridge") sceneLights.garden.push(warm(795,39,35),warm(869,49,32));
}
