import type { ItemId } from "./items";
import type { TownResidentId } from "./town-dialogue";
import type { GameId } from "./arcade-engines";
import type { Point } from "./core";
export const mineRules = [
  "6 × 5 块石砖里藏着 4 道裂隙。翻开全部 26 块安全砖就能过关，插旗多少不影响胜负。翻到裂隙则本局结束。",
  "第一次翻开的砖和周围最多八块都安全。数字表示周围八个方向（含斜角）共有几道裂隙。空白砖会连同相邻的安全区域一起展开。",
  "鼠标左键翻开，右键在指向的砖上插旗，再点右键拔旗。带旗的砖受保护，要先拔旗才能翻开。",
  "触屏直接点砖翻开。打开「触屏插旗」后，点砖即可插旗或拔旗，关闭后恢复翻开。",
  "键盘用方向键选砖，空格翻开。菜单键或 Shift + F10 可以切换旗子，也可以用 Tab 选中「标记所选格」并按 Enter。每盘有三次「安全提示」，每次可翻开一块未标记的安全砖。",
] as const;
export const ARCADES: Record<
  GameId,
  {
    title: string;
    short: string;
    scene: "town" | "ruins";
    x: number;
    y: number;
    reward: ItemId;
    instructions: string;
  }
> = {
  snake: {
    title: "苔纹贪吃蛇",
    short: "蛇纹苔庭",
    scene: "ruins",
    x: 126,
    y: 326,
    reward: "candyClip",
    instructions: "用方向键 / WASD 或画面上的方向按钮引导玉蛇，点亮 6 枚叶芽。留意石壁和自己的蛇尾。",
  },
  blocks: {
    scene: "town",
    title: "晚安方块",
    short: "周年积木角",
    x: 1057,
    y: 492,
    reward: "headphones",
    instructions: "左右移动，上键旋转，下键加速，空格落下。在同一局中消除 4 行即可获得奖励。",
  },
  hop: {
    scene: "town",
    title: "月兔跳一跳",
    short: "月兔台",
    x: 448,
    y: 570,
    reward: "moonBag",
    instructions:
      "按住空格或蓄力键，松开跳跃；短按近跳，长按远跳。到达 8 个新平台。",
  },
  flight: {
    scene: "town",
    title: "芙芙晚安飞行",
    short: "星门试飞点",
    x: 710,
    y: 454,
    reward: "starWings",
    instructions: "点击画面或按空格轻拍翅膀，穿过 8 道星门。",
  },
  link: {
    scene: "town",
    title: "晚安心愿连连看",
    short: "心愿连连阵",
    x: 570,
    y: 332,
    reward: "roseDress",
    instructions:
      "连接相同心愿图案，连线最多拐两次。没有倒计时，可以使用提示和洗牌。在同一局中连成 8 对，奖励会自动放进背包。",
  },
  mines: {
    title: "星纹石阵扫雷",
    short: "北廊星图室",
    scene: "ruins",
    x: 450,
    y: 143,
    reward: "mintCape",
    instructions:
      "左键翻砖，右键插旗或拔旗。触屏可切换插旗。避开 4 道裂隙，翻开 26 块安全砖。",
  },
  miner: {
    title: "琥珀深井黄金矿工",
    short: "琥珀矿井",
    scene: "ruins",
    x: 792,
    y: 326,
    reward: "starShoes",
    instructions:
      "古绞盘在琥珀井里摇摆。对准晶矿或铜铃，按空格或点「放下星光钩」。在同一局中收集 160 矿光，奖励会自动放进背包。不限时，落空不扣分。",
  },
};
export function arcadesIn(scene: "town" | "ruins") {
  return (Object.entries(ARCADES) as [GameId, (typeof ARCADES)[GameId]][])
    .filter(([, game]) => game.scene === scene);
}
export interface TownNpc {
  id: TownResidentId;
  name: string;
  role: string;
  x: number;
  y: number;
  sprite: number;
  approach?: Point;
  appearance?: "yeshenhua" | "guest";
  game?: GameId;
}
export const TOWN_NPCS: TownNpc[] = [
  {
    id: "florist",
    name: "青芽",
    role: "花店店主",
    x: 275,
    y: 240,
    approach: { x: 260, y: 260 },
    sprite: 0,
  },
  {
    id: "baker",
    name: "栗栗",
    role: "蛋糕师",
    x: 777,
    y: 319,
    sprite: 1,
  },
  {
    id: "post",
    name: "红笺",
    role: "周年邮差",
    x: 232,
    y: 624,
    approach: { x: 243, y: 636 },
    sprite: 2,
  },
  {
    id: "maker",
    name: "紫凌",
    role: "饰品工匠",
    x: 1168,
    y: 437,
    sprite: 3,
  },
  {
    id: "radio-host",
    name: "夜神华",
    role: "晚安电台主持",
    x: 1305,
    y: 842,
    sprite: 4,
    appearance: "yeshenhua",
  },
  {
    id: "books",
    name: "墨桃",
    role: "相册书屋店主",
    x: 838,
    y: 798,
    approach: { x: 858, y: 798 },
    sprite: 5,
  },
  {
    id: "snake-keeper",
    name: "青团",
    role: "遗迹引路人",
    x: 528,
    y: 425,
    approach: { x: 515, y: 438 },
    sprite: 6,
    game: "snake",
  },
  {
    id: "blocks-keeper",
    name: "桃汽",
    role: "积木角引导员",
    x: 1075,
    y: 554,
    approach: { x: 1054, y: 547 },
    sprite: 7,
    game: "blocks",
  },
  {
    id: "hop-keeper",
    name: "阿澈",
    role: "月兔台管理员",
    x: 529,
    y: 621,
    approach: { x: 544, y: 636 },
    sprite: 8,
    game: "hop",
  },
  {
    id: "flight-keeper",
    name: "柚星",
    role: "晚安飞行员",
    x: 765,
    y: 500,
    approach: { x: 740, y: 505 },
    sprite: 9,
    game: "flight",
  },
  {
    id: "welcome",
    name: "银铃",
    role: "庆典迎宾员",
    x: 625,
    y: 565,
    sprite: 10,
  },
  {
    id: "photo-visitor",
    name: "暖栗",
    role: "街角摄影爱好者",
    x: 937,
    y: 491,
    approach: { x: 925, y: 510 },
    sprite: 11,
  },
  {
    id: "walker",
    name: "蓝莓",
    role: "散步的镇民",
    x: 492,
    y: 797,
    sprite: 12,
  },
  {
    id: "bunny",
    name: "绒月",
    role: "月兔吉祥物",
    x: 740,
    y: 535,
    sprite: 13,
  },
  {
    id: "cat",
    name: "奶糖",
    role: "巡街小猫",
    x: 1092,
    y: 180,
    sprite: 14,
  },
  {
    id: "xiaoyou",
    name: "一橙橘小佑",
    role: "提果篮的来宾",
    x: 436,
    y: 892,
    approach: { x: 467, y: 916 },
    sprite: 0,
    appearance: "guest",
  },
  {
    id: "guli",
    name: "故里",
    role: "烘焙跑腿员",
    x: 862,
    y: 324,
    approach: { x: 840, y: 329 },
    sprite: 1,
    appearance: "guest",
  },
  {
    id: "qianxiao",
    name: "浅笑",
    role: "卡牌爱好者",
    x: 1198,
    y: 509,
    approach: { x: 1183, y: 521 },
    sprite: 2,
    appearance: "guest",
  },
];
export const TOWN_FRAMES = [
  { x: 65, y: 39, w: 225, h: 318 },
  { x: 374, y: 20, w: 207, h: 337 },
  { x: 665, y: 36, w: 224, h: 320 },
  { x: 936, y: 26, w: 248, h: 332 },
  { x: 1250, y: 32, w: 221, h: 326 },
  { x: 80, y: 371, w: 206, h: 320 },
  { x: 364, y: 374, w: 200, h: 319 },
  { x: 647, y: 371, w: 243, h: 322 },
  { x: 951, y: 376, w: 199, h: 322 },
  { x: 1240, y: 385, w: 243, h: 314 },
  { x: 75, y: 710, w: 206, h: 297 },
  { x: 338, y: 711, w: 258, h: 296 },
  { x: 647, y: 707, w: 233, h: 300 },
  { x: 993, y: 735, w: 146, h: 272 },
  { x: 1263, y: 771, w: 187, h: 236 },
];

export const TOWN_TALKED_KEY = "fufu-town-talked-v1";
export function readTownVisits(raw: string | null) {
  try {
    const list = JSON.parse(raw ?? "null");
    if (Array.isArray(list)) return TOWN_NPCS.filter(npc => list.includes(npc.id)).map(npc => npc.id);
  } catch { /* Optional local save. */ }
  return [];
}
