import { lightEnergyAt, lightExposure, outdoorLightReach } from "./light-falloff.ts";
import type { BaseSceneId } from "./maps";
import { townGates, southStreetLamp } from "./gate-layout.ts";
import { blockBoard, flightRings, rabbitPlatforms, wishPairs } from "./town-attraction-layout.ts";
export interface Light {
  x: number;
  y: number;
  radius: number;
  color: string;
  /** The artwork supplies its own light color (window glass or a lit screen). */
  selfLit?: boolean;
}
// Scale the visible pool to the outer reach of its fading light.
const warm = (x: number, y: number, pool = 48): Light => ({
  x,
  y,
  radius: pool * 2.25,
  color: "#ffe6aa",
});
const bulbs = (radius: number, centers: number[][]) => centers.map(([x, y]) => warm(x, y, radius));
export function drawLightHalo(c: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, radius);
  for (let stop = 0; stop <= 16; stop++) {
    const distance = stop / 16;
    const opacity = .58 * lightExposure(lightEnergyAt(distance * distance));
    const alpha = Math.round(opacity * 255).toString(16).padStart(2, "0");
    light.addColorStop(distance, color + alpha);
  }
  c.fillStyle = light;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
export const sceneLights: Record<BaseSceneId, Light[]> = {
  meadow: [], // The meadow renderer owns its fixed night sky and local lights.
  ruins: [], // Lanterns and crystal light are painted into the chambers. Puzzle glows follow progress.
  room: [
    warm(549, 67, 55), warm(41, 146, 58),
    { x: 83, y: 60, radius: 62, color: "#b5d7f4" },
    ...bulbs(10, [
      [17,62],[27,47],[36,32],[55,21],[73,29],[97,27],[121,28],[148,18],[176,13],[191,37],
      [419,61],[424,15],[445,13],[462,22],[485,29],[509,31],[542,18],[562,33],[573,47],[582,67],
    ]),
    { x: 300, y: 40, radius: 112, color: "#9ab9ef", selfLit: true },
  ],
  garden: [
    // Front door, illuminated panes, porch lanterns and the central stone walk.
    ...bulbs(22, [[380,31],[441,35],[501,31],[387,75],[494,75],[412,77],[469,77]]),
    ...bulbs(31, [[327,86],[343,72],[539,72],[555,87],[350,126],[532,126],[410,151],[470,151],
      [394,202],[488,202],[384,281],[498,282],[359,311],[525,311],[384,405],[497,405]]),
    // Fence posts, balloon stall, photo spot and the picnic lawn.
    ...bulbs(29, [[85,86],[206,118],[129,248],[276,245],[95,336],[154,440],[289,457],[299,485],
      [35,489],[91,506],[366,515],[396,555],[483,556],[601,476],[789,459],[819,477],[869,454],[802,527]]),
    ...bulbs(25, [[877,87],[796,132],[825,167],[840,192],[842,288],[848,369]]),
    // Cinema lanterns include the narrow glass one just left of the screen.
    ...bulbs(22, [[610,241],[633,230],[647,241],[785,249],[800,239],[601,285],[631,312],[751,326],[804,285]]),
    ...bulbs(12, [[644,269],[656,270],[760,279],[771,282],[186,466],[185,234],[200,235],[216,234]]),
    { x: 199, y: 442, radius: 52, color: "#a9dcff" },
    { x: 715, y: 161, radius: 25, color: "#a9dcff" },
    { x: 715, y: 210, radius: 106, color: "#bfd6ee", selfLit: true },
    // Each star on a festoon lights just its own bulb and nearby greenery.
    ...bulbs(8, [
      [83,12],[109,23],[122,32],[138,42],[156,40],[187,40],[206,37],[217,26],[244,31],
      [256,37],[269,46],[284,43],[315,36],[329,26],[339,17],
      [542,22],[553,26],[564,35],[584,39],[614,31],[632,43],[654,43],[666,37],
      [690,41],[706,45],[732,47],[747,44],[765,35],[775,26],
      [40,222],[57,230],[80,230],[103,223],[117,213],[128,203],
      [35,336],[50,337],[69,335],[82,333],[87,323],
      [603,218],[613,213],[625,207],[637,206],[649,198],[665,156],[682,149],[696,151],
      [735,155],[749,157],[768,160],[785,207],[798,215],[809,221],[818,229],
      [137,575],[152,579],[167,582],[185,581],[204,578],[229,578],[243,581],[258,584],[276,582],[291,578],
      [607,574],[622,578],[638,578],[654,577],[676,578],[692,581],[708,583],[725,582],[740,578],
    ]),
  ],
  challenge: [
    // Pillar lamps around the streams and either side of the south gate.
    [384, 499, 38], [517, 499, 38], [66, 162, 25], [5, 358, 24], [215, 500, 25],
    [835, 217, 25], [826, 241, 23], [887, 274, 23], [894, 352, 25],
    // Each visible bulb follows the sag of its strand. Partly hidden bulbs cast a smaller glow.
    [8, 97, 17], [31, 91, 16], [47, 83, 16], [67, 67, 17], [85, 44, 16],
    [107, 27, 8], [122, 34, 16], [139, 31, 9], [159, 26, 12], [175, 20, 14], [192, 13, 8],
    [714, 14, 10], [728, 25, 14], [743, 27, 8], [757, 35, 15], [780, 48, 16],
    [801, 65, 16], [824, 72, 17], [845, 78, 15], [857, 95, 16], [889, 108, 17], [889, 120, 10],
    [110, 492, 17], [135, 508, 16], [150, 515, 7], [172, 516, 12], [188, 511, 15],
    [687, 493, 16], [709, 508, 15], [724, 514, 15], [749, 514, 15], [773, 504, 15],
    [796, 492, 17], [889, 483, 15],
  ].map(([x, y, r]) => warm(x, y, r)),
  town: [
    // Glass centers on the HD street painting. The southern gate owns its lamp below.
    ...bulbs(54, [
      [451,227],[434,281],[513,206],[700,296],[583,373],[836,376],[585,519],
      [940,324],[936,182],[1043,136],[1164,59],[1220,34],[1278,121],[1344,5],
      [1388,210],[875,421],[1171,476],[1327,481],[585,893],[473,639],[392,823],
      [447,777],[374,531],[884,226],
    ]),
    { x:976, y:499, radius:78, color:"#bdebe4" }, // Blue glass by the block board.
    warm(885,275,17), // Small amber lamp on the lower bakery steps.
    warm(1393,54,43), warm(1464,54,43), // Lanterns on the quarry entrance overlay.
    // Smaller pools on the storefronts keep neighboring panes and brasswork legible.
    ...bulbs(23, [
      [246,193],[700,201],[733,201],[1035,76],[1077,328],[1103,335],[1137,349],
      [228,580],[930,713],[1286,761],[1396,770],
    ]),
    warm(rabbitPlatforms[1].x + 4, rabbitPlatforms[1].y - 19, 22),
    warm(blockBoard.x - 44, blockBoard.y - 30, 15),
    warm(flightRings[1].x, flightRings[1].y - 92, 16),
    warm(flightRings[0].x - 11, flightRings[0].y - 47, 13),
    warm((wishPairs[1].left.x + wishPairs[1].right.x) / 2, wishPairs[1].left.y - 4, 15),
  ],
};
for (const g of townGates) {
  if (g.kind==="wicket")
    sceneLights[g.scene].push(g.scene==="town" ? warm(southStreetLamp.x,southStreetLamp.lightY,40) : warm(515,515,32));
  if (g.kind==="bridge") sceneLights.garden.push(warm(795,39,35),warm(869,49,32));
}
// Include the gate lamps in the same outdoor falloff as the paths they illuminate.
for (const scene of ["garden", "challenge", "town"] as const) {
  for (const lamp of sceneLights[scene]) lamp.radius *= outdoorLightReach;
}
