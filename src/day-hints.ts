import type { Phase } from "./day";
import type { SceneId } from "./maps";

export const sceneDayHints: Record<SceneId, Record<Phase, string>> = {
  room: {
    dawn: "晨光从窗边照进来",
    day: "翻一页回忆相册",
    dusk: "累了就回小床歇歇",
    night: "愿温暖始终陪伴",
  },
  garden: {
    dawn: "小屋门外，晨露花醒了",
    day: "到气球摊放飞心愿",
    dusk: "沿溪找找金色小纸船",
    night: "往花坛边找找萤火",
  },
  challenge: {
    dawn: "去花园北边找晨露花",
    day: "到苹果树下摘一颗苹果",
    dusk: "石桥南边漂来小纸船",
    night: "沿溪去找萤火心愿",
  },
  town: {
    dawn: "沿北街走走，看看晨光",
    day: "到广场和镇民打声招呼",
    dusk: "沿南街看看屋顶的夕光",
    night: "街灯照着回家的路",
  },
  meadow: {
    dawn: "想回花园，就走月芽传送阵",
    day: "低头找找草间的落星",
    dusk: "看看收着星光的玻璃瓶",
    night: "在营火边坐一会儿",
  },
  ruins: {
    dawn: "石灯还亮着，沿石廊走走",
    day: "南阶有一本寻环笔记",
    dusk: "去读读石廊的三块铭文",
    night: "在听月泉旁听一段旧电波",
  },
  "town-florist": {
    dawn: "推开温室的气窗，听一声吊铃",
    day: "挑一片花瓣，压成窗光花签",
    dusk: "迎着斜光看看花瓣的纹路",
    night: "花架旁亮着灯，慢慢看花",
  },
  "town-baker": {
    dawn: "白板上画着圆圈和一支胖箭头",
    day: "烤几块草莓小饼，装进铁盒",
    dusk: "到白板上找找画歪的草莓",
    night: "看看白板上留给明早的小烤盘",
  },
  "town-maker": {
    dawn: "晨光照过黄铜材料柜",
    day: "转动铜片，让星影对准月牙",
    dusk: "打开材料柜，看看铜片上的锤纹",
    night: "到灯下看看磨得发亮的铜片",
  },
  "town-post": {
    dawn: "翻开分信格的木牌，看看晨邮路线",
    day: "挑张风景片，盖一枚月牙邮戳",
    dusk: "溪边的收信路线写在木牌上",
    night: "翻到晚邮，看看明早往哪儿送信",
  },
  "town-books": {
    dawn: "卷起竹帘，看看沾着晨露的青瓦",
    day: "拉开折页，把画里的池岸连起来",
    dusk: "斜阳给窗外的屋檐描了金边",
    night: "去窗边看看树影后的街灯",
  },
  "town-radio": {
    dawn: "清晨收了播，还可以坐下试听",
    day: "从溪水和檐铃里选一段片头",
    dusk: "开播前，戴耳机试试声音",
    night: "把一句晚安录进试播带",
  },
  "town-hall": {
    dawn: "看看展架上的小镇街景",
    day: "到展柜前看看一路收来的纪念品",
    dusk: "摇动影箱，看纸上的街灯亮起来",
    night: "从影箱抽出一张亮灯夜票根",
  },
};
