import { courageLandmarks } from "./courage-layout.ts";
import { courageActorScale } from "./courage-actors.ts";
import type { Hotspot, SceneId } from "./maps.ts";

type VisitorKey = "zhenghao" | "rabe" | "dianziyang" | "pigeon";
export interface AnniversaryVisitor {
  key: VisitorKey;
  scene: SceneId;
  row: number;
  size: number;
  spot: Hotspot;
  footWidth: number;
}

function visitor(key: VisitorKey, name: string, scene: SceneId, row: number, size: number,
  x: number, y: number, approachX: number, approachY: number, width: number, height: number,
  footWidth: number): AnniversaryVisitor {
  const pet = key === "zhenghao";
  const objectBox = {x: -width / 2, y: -height, w: width, h: height + 2};
  // The standing sheep has a narrow crown above its fleece. Keep the empty
  // corners available to the residents walking down the mine road behind it.
  const hitAreas = key === "dianziyang" ? [
    { x:x-10, y:y-33, w:17, h:5 }, { x:x-13, y:y-28, w:25, h:5 },
    { x:x-16, y:y-23, w:32, h:16 }, { x:x-12, y:y-7, w:24, h:9 },
  ] : [{...objectBox, x: x + objectBox.x, y: y + objectBox.y}];
  return {key, scene, row, size, footWidth, spot: {
    id: "visitor-" + key, title: name, x, y, approach: {x: approachX, y: approachY},
    radius: key === "rabe" ? 43 : 36, selfMarked: true, markerOffset: Math.round(height / 2),
    hitAreas,
    cue: {kind: pet ? "pet" : "talk", action: pet ? "摸摸正号" : "与" + name + "交谈",
      verb: pet ? "摸摸" : "交谈", anchor: {x: key === "dianziyang" ? 5 : Math.round(width * .29), y: 4 - height},
      natural: true, objectBox},
  }};
}

// These all-day encounters have their own identities outside the scheduled resident roster.
export const anniversaryVisitors = [
  visitor("zhenghao", "正号", "town", 0, 36, 798, 963, 777, 962, 25, 30, 10),
  visitor("rabe", "Rabe", "challenge", 1, 56 * courageActorScale, courageLandmarks.rabe.x, courageLandmarks.rabe.y, 1279, 186, 43 * courageActorScale, 49 * courageActorScale, 12),
  visitor("dianziyang", "电子羊", "town", 2, 40, 982, 273, 958, 283, 32, 33, 12),
  visitor("pigeon", "鸽子", "garden", 3, 29, 710, 144, 686, 149, 23, 24, 8),
];
