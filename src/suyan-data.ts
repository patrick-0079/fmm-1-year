import type { Obstacle } from "./core.ts";
import type { Hotspot } from "./maps.ts";

const foot = { x: 625, y: 166 };

/** On the grass just west of the cinema, with room to walk up to her hat. */
export const suyanSpot: Hotspot = {
  id: "garden-guest-suyan",
  title: "苏颜 · 花园来宾",
  ...foot,
  approach: { x: foot.x, y: foot.y + 24 },
  radius: 36,
  selfMarked: true,
  hitAreas: [{ x: foot.x - 18, y: foot.y - 44, w: 36, h: 47 }],
  cue: {
    kind: "talk", action: "与苏颜交谈", verb: "交谈", natural: false,
    anchor: { x: 14, y: -38 },
    objectBox: { x: -18, y: -44, w: 36, h: 47 },
  },
};

export const suyanFootprint: Obstacle = {
  yieldsOnArrival: true,
  label: "来宾 · 苏颜", x: suyanSpot.x - 5, y: suyanSpot.y - 5, w: 10, h: 8,
};
