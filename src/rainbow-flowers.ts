import { courageBloomHitAreas, courageLandmarks, courageRareBloomBounds } from "./courage-layout.ts";
import type { Hotspot, SceneId } from "./maps.ts";

export const rainbowFlowers = [
  { id: "prism-rose", name: "绯红心愿蔷薇", shortName: "蔷薇", meaning: "惦念", verse: "粉伞下多摆了一只茶杯。今天的第一个愿望，是等到你。",
    scene: "garden", place: "周年花园 · 粉伞茶桌下方", color: "#c95673", mapSize: 13, x: 291, y: 160, approach: {x:314,y:169} },
  { id: "prism-calendula", name: "橙光晚霞金盏菊", shortName: "金盏菊", meaning: "珍藏", verse: "放映散场了，草尖还留着晚霞。想把我们一起笑过的那一幕，夹进这一年。",
    scene: "garden", place: "周年花园 · 放映草坪南缘", color: "#db963d", mapSize: 12, x: 676, y: 376, approach: {x:700,y:385} },
  { id: "prism-lily", name: "金黄星愿百合", shortName: "百合", meaning: "勇气", verse: "走上石桥的时候，脚步有点抖也没关系。你肯迈出的那一步，已经在发光。",
    scene: "challenge", place: "勇气花园 · 石桥东边的草地", color: "#b5913f", ...courageLandmarks.lily, approach: {x:1053,y:549} },
  { id: "prism-peony", name: "碧绿四叶芍药", shortName: "芍药", meaning: "分享", verse: "捡到四叶的幸运，也捡到树下最甜的苹果。我们一人一半，好运就有了两份。",
    scene: "challenge", place: "勇气花园 · 苹果树西边", color: "#4f956f", ...courageLandmarks.peony, approach: {x:1191,y:430} },
  { id: "prism-bell", name: "天青溪语风铃", shortName: "风铃", meaning: "倾听", verse: "池边的风歇了，你慢慢说。再小的心事，我都愿意从头听完。",
    scene: "town", place: "周年小镇 · 南岸池塘边", color: "#4f9fae", mapSize: 13, x: 685, y: 949, approach: {x:710,y:966} },
  { id: "prism-iris", name: "靛蓝月影鸢尾", shortName: "鸢尾", meaning: "重新开始", verse: "积木塔倒在了月影里。来，你扶住这一块，我捡起那一块，我们再搭一次。",
    scene: "town", place: "周年小镇 · 周年积木角西南的花草边", color: "#6679b6", mapSize: 14, x: 1026, y: 535, approach: {x:1049,y:541} },
  { id: "prism-cosmos", name: "浅紫晚安秋英", shortName: "秋英", meaning: "长情", verse: "趁邮局还亮着灯，把今晚的晚安寄给你。明年的第一声早安，也留给你。",
    scene: "town", place: "周年小镇 · 邮局旁的草坪", color: "#a071b1", mapSize: 12, x: 515, y: 631, approach: {x:495,y:642} },
] as const;
export const rainbowIds: readonly string[] = rainbowFlowers.map(f => f.id);
export const meadowOpen = (found: readonly string[]) => rainbowIds.every(id => found.includes(id));

export function rainbowReminderStrength(elapsed: number, reducedMotion: boolean) {
  const interval = 30, duration = 3;
  if (elapsed < interval) return 0;
  const phase = elapsed % interval;
  if (phase >= duration) return 0;
  return reducedMotion ? 1 : Math.min(1, phase / .4, (duration - phase) / .6);
}

export function pickRainbow(found: string[], scene: SceneId, id: string) {
  const flower = rainbowFlowers.find(f => f.id === id && f.scene === scene);
  if (!flower || found.includes(id)) return;
  found.push(flower.id);
  return flower;
}
export function rainbowFlowerBounds(flower: typeof rainbowFlowers[number]) {
  if (flower.scene === "challenge") return courageRareBloomBounds[flower.id];
  const size = flower.mapSize;
  return { x: flower.x - size / 2, y: flower.y + 1 - size, w: size, h: size };
}

export function rainbowSpot(flower: typeof rainbowFlowers[number]): Hotspot {
  const bounds = rainbowFlowerBounds(flower);
  const title = "采下" + flower.name;
  const anchor = { x: Math.round(bounds.w * .22), y: Math.round(bounds.y + bounds.h * .30 - flower.y) };
  // The blossom is its own marker; keep the generous reach for touch and keyboard.
  return { ...flower, title, markerOffset: Math.round(bounds.h / 2), radius: 37, selfMarked: true,
    cue: { kind: "collect", verb: "采下", action: title, natural: true, anchor,
      objectBox: { x: bounds.x - flower.x, y: bounds.y - flower.y, w: bounds.w, h: bounds.h } },
    hitAreas: flower.scene === "challenge" ? courageBloomHitAreas[flower.id] : undefined };
}
// The open lawn between the balloon stand and the check-in sign, southwest of Xiaoye.
const circleCenter = { x: 220, y: 365 };
export const meadowGate: Hotspot = {
  id:"prism-arch", title:"七色传送阵 · 去花海", portal:"meadow", portalExit:"meadow-exit",
  ...circleCenter, approach: {x:circleCenter.x,y:circleCenter.y+20}, color:"#b28cc9", radius:38, markerOffset:0, selfMarked:true,
  hitAreas: [
    {x:circleCenter.x-28,y:circleCenter.y-8,w:56,h:16},
    {x:circleCenter.x-21,y:circleCenter.y-12,w:42,h:24},
    {x:circleCenter.x-12,y:circleCenter.y-15,w:24,h:30},
  ],
  cue: {kind:"exit", action:"前往花海", verb:"前往", natural:true,
    anchor:{x:0,y:0}, objectBox:{x:-28,y:-14,w:56,h:28}},
};
