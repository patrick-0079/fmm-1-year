import { actionOption } from "../src/dialogue-options";
import { arriveOnShift, scheduledResident } from "./resident-visits";
import { World, scenes, type SceneId } from "../src/world";
import { SAVE_KEY, canStand, readProgress, type Point } from "../src/core";
import { rainbowFlowers, meadowGate } from "../src/rainbow-flowers";
import { producers } from "../src/content";
import { JOURNEY_KEY, readJourney } from "../src/journey";
import { NATURE_KEY } from "../src/nature-save";
import { townGates, gateSignFoot } from "../src/gate-layout";
import { bassStand } from "../src/room-props";
import { bassScore } from "../src/bass-score";
import { townEchoGate, ruinsExit, echoAltar, echoPool } from "../src/ruins-map";
import { southNotebook, ringSpots, moonPlate, mirrorSpots } from "../src/ruins-map";
import { INVENTORY_KEY, readInventory } from "../src/items";
import { elderPlaces } from "../src/elders-data";
import { ARCADES, TOWN_NPCS } from "../src/town-data";
import { residentTownScene } from "../src/town-routines";
import { townInteriors } from "../src/town-interiors";
import { verifyGuests, verifyGardenDiscovery } from "./guest-cases";
import { verifyAchievementBook } from "./achievement-book-cases";
import { verifyFullBadgeRoute } from "./full-badge-route";
import { verifyArcadeStamps } from "./achievement-arcade-route";
import { verifyLetterAndMeadowStamps } from "./achievement-mail-route";
import { verifyFieldTrip } from "./field-trip-cases";
import { verifyTownResidents } from "./town-dialogue-cases";
import { verifyWardrobe, verifyJournalInput } from "./wardrobe-cases";
import { verifyReadingControls } from "./reading-cases";
import { verifyNavigationRaces } from "./adversarial-cases";
import { foxNook } from "../src/room-props";
import { interactionHitY } from "../src/interaction";
import { rabbitPlatforms } from "../src/town-attraction-layout";
import { checkTapSurface } from "./hotspot-pointer-cases";

// Manual fixture visits keep a private save. The cross-tab runner supplies its
// own isolated browser context so it can exercise real storage events.
const space="fufu-only-exploration-fixture/";
if (!("qaUseBrowserStorage" in window)) Object.defineProperty(window,"localStorage",{value:{
  getItem:(key:string)=>sessionStorage.getItem(space+key),
  setItem:(key:string,value:string)=>sessionStorage.setItem(space+key,value),
  removeItem:(key:string)=>sessionStorage.removeItem(space+key),
}});
let world!: World;
const originalLoad=World.prototype.load;
World.prototype.load=function(...args) {
  world=this;
  World.prototype.load=originalLoad;
  return originalLoad.apply(this,args);
};
await import("../src/main");
const q=<T extends HTMLElement=HTMLElement>(selector:string) => document.querySelector<T>(selector)!;
const expect=(ok:unknown,label:string)=>{if(!ok) throw new Error(label);};
const log=(label:string)=> {const li=document.createElement("li");li.textContent=label;q("#evidence").append(li);};
const state=()=>readProgress(localStorage.getItem(SAVE_KEY));
const landing=()=>readJourney(localStorage.getItem(JOURNEY_KEY),state().rainbowFlowers);
// A background preview can draw only once a second. The game deliberately caps
// movement per frame, so judge arrival by state, with time for those slow frames.
const wait=async(check:()=>boolean,ms=30000)=>{
  const until=performance.now()+ms;
  while (!check()) {if(performance.now()>until) throw new Error("等待游戏状态超时"); await new Promise(r=>setTimeout(r,24));}
};
const key=(name:string,down=true,el:Element=world.canvas)=>el.dispatchEvent(new KeyboardEvent(down?"keydown":"keyup",{key:name,bubbles:true,cancelable:true}));
function chooseActivity(prefix: string) {
  const button = [...document.querySelectorAll<HTMLButtonElement>(".activity-actions button")].find(el=>el.textContent?.startsWith(prefix));
  if (!button) throw Error("缺少互动选项："+prefix);
  button.click();
}
function openKeepsakes() {
  q(".bag-toggle").click();
  q('.bag-tabs [data-tab="keepsakes"]').click();
}
function readJournal(page: number) {
  openKeepsakes();
  q("[data-notebook]").click();
  q(`[data-journal-page="${page}"]`).click();
  return q(".ruin-journal");
}
async function start() {
  await wait(()=>!q<HTMLButtonElement>(".enter-button").disabled);
  q(".enter-button").click();
}
async function placeOnMap(scene: SceneId, at: Point) {
  await world.prepareScene(scene);
  world.switchScene(scene, at);
}
async function insideMeadow() {
  await wait(()=>world.scene==="meadow" && !world.paused);
  expect(q("#location-name").textContent?.includes("花海"),"新地图标签有误");
  expect(q(".time-pill").textContent?.includes("静夜"),"花海错误地显示普通地图的时间");
  expect(world.meadowSprites?.naturalWidth,"花海可互动时小羊与落星尚未就绪");
}
const meadowSpot = (id: string) => scenes.meadow.spots.find(s => s.id === id)!;
function closeStarReader() {
  const reader=q(".meadow-star-reader");
  if (!reader.hidden) q(".meadow-star-reader-close").click();
}
function closeStarBottle() {
  const bottle=document.querySelector<HTMLElement>(".star-bottle-page");
  if (bottle && !bottle.hidden) {
    q(".star-bottle-return").click();
    expect(!bottle.querySelector(".quiet-star-effect"),"收起星光瓶后残留了上一颗星的光效");
  }
}
function checkQuietEffect(host: Element, expected: boolean, label: string) {
  const effects=host.querySelectorAll<SVGElement>("svg.quiet-star-effect");
  expect(effects.length===(expected?1:0),label+(expected?"应只有一份柔和星光":"不应残留无寄语星光"));
  if (expected) {
    expect(effects[0].getAttribute("aria-hidden")==="true","装饰星光不应被读屏当成正文");
    expect(getComputedStyle(effects[0]).pointerEvents==="none","装饰星光会遮挡物件或星星的点击");
  }
}
function checkBottleCollection() {
  const known=producers.filter(person=>state().creditStars.includes(person.id));
  const bottle=q(".star-bottle-page");
  expect(!bottle.hidden && world.suspended,"星光瓶没有打开游戏内特写并暂停探索");
  if (bottle.dataset.compact==="true" && bottle.dataset.view==="reading") q(".star-bottle-back").click();
  const ids=[...bottle.querySelectorAll<HTMLButtonElement>(".star-bottle-star")].map(button=>button.dataset.starId!);
  expect(ids.join()===known.map(person=>person.id).join(),"已收集星星没有同时显示在同一个瓶子里");
  expect(!bottle.querySelector(".star-bottle-page-number"),"星光瓶不应保留分页页码");
  expect(q(".star-bottle-count").textContent?.includes(String(known.length)),"瓶中收藏数不正确");
  if (!known.length) expect(!producers.some(person=>bottle.textContent?.includes(person.name)),"空瓶泄露了未发现的署名");
  expect(q(".star-whisper").hidden,"打开星光瓶后草地上的署名仍然显示");
  checkQuietEffect(q(".star-whisper"),false,"打开星光瓶后草地署名");
}
function selectBottleStar(person: typeof producers[number]) {
  const before=state().creditStars.join();
  const bottle=q(".star-bottle-page");
  if (bottle.dataset.compact==="true" && bottle.dataset.view==="reading") {
    q(".star-bottle-back").click();
    const vessel=q(".star-bottle-vessel").getBoundingClientRect();
    expect(vessel.width>0 && vessel.height>0,"返回瓶中时瓶身尺寸尚未恢复，会让立即点击偏离星星");
    for(const button of bottle.querySelectorAll<HTMLButtonElement>(".star-bottle-star")) {
      const rect=button.getBoundingClientRect(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      expect(x>=vessel.left && x<=vessel.right && y>=vessel.top && y<=vessel.bottom,"返回瓶中后星星触点落在瓶身外");
    }
  }
  q(`[data-star-id="${person.id}"]`).click();
  expect(q(".star-bottle-name").textContent===person.name,"瓶内选择的星星署名不正确");
  expect(q(".star-bottle-message").textContent?.replace(/\s/g,"")===person.message.replace(/\s/g,""),"瓶内寄语未读取当前完整正文，或空文带有占位符");
  expect(state().creditStars.join()===before,"瓶内重读不应更改已收集名单");
  const blank=!person.message.trim();
  checkQuietEffect(bottle,blank,"瓶内选星");
  if (blank) {
    checkQuietEffect(q(`[data-star-id="${person.id}"]`),true,"当前选中的无寄语星");
    expect(q(".star-bottle-message").hidden && bottle.dataset.view==="bottle","无寄语星不应打开空信纸或切到阅读画面");
  }
  expect(world.suspended && !bottle.hidden,"点选星星不应提前结束瓶子的输入隔离");
}
function checkBottleQuietEffects() {
  const known=producers.filter(person=>state().creditStars.includes(person.id));
  const blank=known.filter(person=>!person.message.trim()), written=known.find(person=>person.message.trim());
  expect(known.length,"先收集至少一颗落星，再检查瓶内切换");
  const before=state().creditStars.join();
  // Re-selecting restarts one effect; switching stars must remove the old one.
  if (blank.length) {
    selectBottleStar(blank[0]);
    selectBottleStar(blank[0]);
    if (blank[1]) selectBottleStar(blank[1]);
  }
  if (written) selectBottleStar(written);
  if (blank.length && written) selectBottleStar(blank[0]);
  expect(state().creditStars.join()===before,"空星重选和寄语切换改变了收藏进度");
}
function checkStarWords(person: typeof producers[number]) {
  expect(q(".star-whisper strong").textContent===person.name,"落星署名不正确");
  const reader=q(".meadow-star-reader");
  if (person.message.trim()) {
    expect(!reader.hidden && q(".meadow-star-reader-name").textContent===person.name,"有正文的落星没有打开阅读卡");
    expect(q(".meadow-star-reader-body").textContent?.replace(/\s/g,"")===person.message.replace(/\s/g,""),"落星正文没有完整显示");
    expect(world.paused && !world.suspended,"阅读应只暂停人物，不能冻结花海环境");
    checkQuietEffect(q(".star-whisper"),false,"有寄语的落星");
  } else {
    expect(reader.hidden && !q(".star-whisper").querySelector(":scope > span") && !world.paused && !world.suspended,"未写寄语的落星不应出现正文、占位符或暂停人物");
    checkQuietEffect(q(".star-whisper"),true,"无寄语的落星");
  }
}
async function collectStar(person: typeof producers[number], pointer = false) {
  const spot = meadowSpot(person.id), count = state().creditStars.length;
  world.switchScene("meadow", pointer ? {x: spot.x - 39, y: spot.y + 12} : spot.approach);
  if (pointer) {
    const r = world.canvas.getBoundingClientRect(), pos = world.project({x: spot.x, y: spot.y - 10});
    world.canvas.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true, button:0,
      clientX:r.left + pos.x * r.width / 600, clientY:r.top + pos.y * r.height / 400}));
  } else { key("e"); key("e",false); }
  await wait(()=>state().creditStars.includes(person.id));
  checkStarWords(person);
  expect(!q(".star-whisper").hidden && !world.available(spot), "落星重复出现或署名未显示");
  world.onInteract(spot.id);
  expect(state().creditStars.length===count+1, "落星被重复收集");
  checkStarWords(person);
  closeStarReader();
  expect(!world.paused,"收起星星寄语没有恢复探索");
}
async function checkHarvest() {
  const apple = scenes.garden.spots.find(s=>s.id==="apple")!;
  await placeOnMap("garden", apple.approach);
  for (let i = 1; i <= 3; i++) {
    world.interact();
    await wait(() => q(".bag-count").textContent!.includes("苹果 "+i));
    expect(q(".activity-status").textContent?.includes("还剩 "+(3-i)+" 颗"),"剩余的树果数量不正确");
    if (i === 1) {
      const repeat = q<HTMLButtonElement>(".activity-actions button");
      world.player = { ...scenes.garden.spawn };
      repeat.click();
      expect(q(".activity-hud").hidden, "离开果篮后仍能从旧按钮取苹果");
      world.switchScene("garden", apple.approach);
      repeat.click();
      await navigator.locks?.request(NATURE_KEY, () => {});
      expect(q(".bag-count").textContent?.includes("苹果 1"), "返回果篮时旧按钮还能重复采集");
    } else q(".activity-close").click();
  }
  expect(!world.available(apple),"拿空的果篮仍显示为可采集目标");
  world.onInteract("apple");
  expect(q(".activity-hud").hidden && q(".bag-count").textContent?.includes("苹果 3"),"同一天能收第四颗苹果");
  const flowers = scenes.garden.spots.find(s=>s.id==="flowers")!;
  world.switchScene("garden", flowers.approach);
  for (let i = 1; i <= 3; i++) {
    world.interact();
    await wait(() => q(".bag-count").textContent!.includes("花朵 "+i));
    q(".activity-close").click();
  }
  expect(!world.available(flowers),"采空的花丛仍显示为可采集目标");
  world.onInteract("flowers");
  expect(q(".activity-hud").hidden && q(".bag-count").textContent?.includes("花朵 3"),"同一天能收第四丛花");
  log("拿完果篮的三颗苹果、采完当日三朵花，核对背包数量");
}
async function checkAll() {
  await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  expect(!state().creditStars.length && !state().rainbowFlowers.length, "重置没有清空花谱和落星");
  expect(!producers.some(p=>q(".credits").textContent?.includes(p.name)),"页尾提前公开了名单");
  q(".bag-toggle").click();
  expect(!world.suspended && !world.canvas.parentElement!.inert,"探索打开背包锁住了画布");
  const x=world.player.x;
  key("d",true,q(".bag-close")); await wait(()=>world.player.x>x+4); key("d",false);
  const beforeSelect={...world.player};
  q(".bag-item[data-select]").click();
  await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
  expect(world.player.x===beforeSelect.x && world.player.y===beforeSelect.y,"点选物品格触发了地图寻路");
  expect(!q(".inventory-panel").hidden,"移动时背包意外关闭");
  world.clearInput(); const y=world.player.y;
  world.setTouch(0,1); await wait(()=>world.player.y>y+3); world.setTouch(0,0);
  log("背包展开时 WASD、触屏方向仍能移动，点击物品格只改变试穿");
  key("Escape");
  expect(q(".inventory-panel").hidden,"Esc 未收起衣橱");
  for(const hazard of scenes.challenge.hazards.slice(0,2)) {
    await placeOnMap("challenge", hazard); q(".bag-toggle").click();
    await wait(()=>world.scene==="room" && !q(".bed-note").hidden);
    expect(world.restState?.kind==="lying" && !world.suspended && q(".inventory-panel").hidden,"复活时角色或背包状态不正确");
    expect(landing()?.scene==="room" && landing()?.x===world.restState?.exit.x && landing()?.y===world.restState?.exit.y,"复活没存到床边的安全位置");
    expect(q(".bed-note").textContent?.includes("辛苦啦宝宝"),"便签正文未显示");
    expect(q<HTMLImageElement>(".bed-note img").naturalWidth>0,"便签图片未载入");
    q(".note-close").click(); q(".stand-up").click();
  }
  log("两次实际撞到不同陷阱均回到床上并自动展开小叶子图文便签");
  await world.prepareScene("ruins");
  world.switchScene("ruins",scenes.ruins.spots.find(s=>s.id==="arcade-mines")!.approach);
  world.onInteract("arcade-mines");
  world.onAction(true); world.onAction(false); world.onAction(true); world.onAction(false);
  await wait(()=>(state().arcadeBests.mines ?? 0)>0);
  expect(q(".arcade-score span").textContent?.includes("最高 "+state().arcadeBests.mines),"翻开星纹石砖未记录实得的最高分");
  key("Escape"); key("Escape",false);
  await checkHarvest();
  for(const [i,flower] of rainbowFlowers.entries()) {
    expect(q<HTMLButtonElement>('[data-scene="meadow"]').hidden, "提前出现花海导航");
    world.switchScene("meadow"); expect(world.scene!=="meadow","未集齐时可以绕过入口");
    await placeOnMap(flower.scene, flower.approach);
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    const photo=q<HTMLCanvasElement>("#flowers").getContext("2d")!;
    const pos=world.project({x:flower.x,y:flower.y-14}), scale=world.canvas.width/600;
    photo.drawImage(world.canvas,(pos.x-54)*scale,(pos.y-44)*scale,108*scale,88*scale,i*150,0,150,112);
    photo.fillStyle="#675061"; photo.font="14px sans-serif"; photo.fillText(flower.name,i*150+6,131);
    world.interact();
    expect(state().rainbowFlowers.length===i+1,flower.name+" 的靠近点未能实际采花");
    expect(state().rainbowFlowers.includes(flower.id),"存档缺少 "+flower.name);
    world.onInteract(flower.id);
    expect(state().rainbowFlowers.length===i+1,"同一朵花被重复计算");
  }
  log("三张地图的七处交互均可采集，真实存档去重，前六朵时入口与直达均锁定");
  world.switchScene("garden",meadowGate.approach); world.interact(); await insideMeadow();
  const jar = meadowSpot("meadow-jar"), fire = meadowSpot("meadow-camp");
  world.switchScene("meadow", jar.approach); world.interact();
  checkBottleCollection(); closeStarBottle();
  world.switchScene("meadow",fire.approach); world.interact();
  expect(world.restState?.kind==="sitting" && q(".rest-tools").textContent?.includes("营火"),"营火旁不能坐下");
  world.interact();
  let quietPickups=0;
  const firstVisit = producers.filter(person => person.id !== "star-qianxiao");
  for (const [i, person] of firstVisit.entries()) {
    await collectStar(person,i===0 || (!person.message.trim() && quietPickups===0));
    if (person.message.trim()) continue;
    quietPickups++;
    if (quietPickups===1) {
      world.switchScene("meadow",jar.approach); world.interact();
      checkBottleCollection(); checkBottleQuietEffects(); closeStarBottle();
      expect(!world.paused && !world.suspended,"收起星光瓶后无寄语星的特效阻断探索");
    } else if (quietPickups===2) {
      world.switchScene("garden",meadowGate.approach);
      expect(q(".star-whisper").hidden,"无寄语星的署名没有随切图清理");
      checkQuietEffect(q(".star-whisper"),false,"离开花海后");
      world.switchScene("meadow",jar.approach); await insideMeadow();
    }
  }
  world.switchScene("meadow",jar.approach); world.interact();
  checkBottleCollection(); checkBottleQuietEffects();
  selectBottleStar(producers.find(person => person.id === "star-xiaoye")!); closeStarBottle();
  log("无寄语星仅出现一份柔和星光且不暂停探索，开瓶与切图清理；瓶内重选及空／有寄语切换不叠光、不改收藏");
  const exit=scenes.meadow.spots.find(s=>s.id==="meadow-exit")!;
  world.switchScene("meadow",exit.approach);
  checkTapSurface(world, exit.id, exit);
  world.interact();
  await wait(()=>world.scene==="garden");
  expect(q(".star-whisper").hidden && !q(".time-pill").textContent?.includes("静夜"),"花海特效或时钟泄漏到庭院");
  checkQuietEffect(q(".star-whisper"),false,"返回庭院后");
  expect(Math.hypot(world.player.x-meadowGate.approach.x,world.player.y-meadowGate.approach.y)<3,"返回落脚点错误");
  world.interact(); await insideMeadow();
  log("七色传送阵可往返，营火可坐，鼠标寻路和 E 均能拾星，已拾署名可在瓶中重读");
  const initialX=world.player.x;
  key("ArrowRight"); await wait(()=>world.player.x>initialX+10); key("ArrowRight",false);
  await wait(()=>landing()?.x===world.player.x && landing()?.y===world.player.y);
  const initialY=world.player.y;
  key("ArrowDown"); await wait(()=>world.player.y>initialY+10); key("ArrowDown",false);
  await wait(()=>landing()?.scene===world.scene && landing()?.x===world.player.x && landing()?.y===world.player.y);
  expect(q(".save-status").textContent?.includes("本机已保存 · 花海"),"自动保存后没有显示当前地图");
  sessionStorage.setItem(space+"expected",JSON.stringify({x:world.player.x,y:world.player.y}));
  log("连续移动后自动记住了花海里的实际落脚点，状态栏显示已保存的地图");
}
async function run(check:()=>Promise<void>) {
  q<HTMLButtonElement>("#verify").disabled=true; q("#report").textContent="验收中…"; q("#evidence").replaceChildren();
  try {await check();q("#report").textContent="全部通过";} catch(e) {q("#report").textContent="失败 · "+String(e);}
  finally {q<HTMLButtonElement>("#verify").disabled=false;}
}
q("#verify").addEventListener("click",()=>void run(checkAll));
q("#check-full-badge-route").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  await verifyFullBadgeRoute(world, log, async () => {
    for (const person of producers) await collectStar(person);
  });
}));
for (const [selector,check] of [["#check-arcade-stamps",verifyArcadeStamps],["#check-mail-stamps",verifyLetterAndMeadowStamps]] as const) {
  q(selector).addEventListener("click",()=>void run(async()=>{
    if (!q(".intro-screen").classList.contains("dismissed")) await start();
    await check(world,log);
  }));
}
q("#check-achievements").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  await verifyAchievementBook(world,log);
}));
q("#check-reading").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  await verifyReadingControls(world,log);
}));
q("#check-races").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  await verifyNavigationRaces(world,log);
}));
q("#check-wardrobe").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  await verifyWardrobe(world,log);
  await verifyJournalInput(world,log);
}));
q("#check-residents").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  await verifyTownResidents(world,log);
}));
q("#check-field-trip").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  await verifyFieldTrip(world,log);
}));
q("#check-guests").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  await world.prepareScene("garden");
  await verifyGuests(world);
  log("星星的拒绝、领取、重访、送别，霉霉的两个答案与棉棉，晴糖的三段台词逐字通过");
  await verifyGardenDiscovery(world);
  log("首次遇见两位长者、完整拥抱与中断拥抱，以及跨天拾取三个时段彩蛋的徽章均通过");
}));
q("#check-fox").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  const bubble=q(".fox-bubble"), words=(text:string)=>!bubble.hidden && bubble.textContent===text;
  const mat = scenes.room.spots.find(spot => spot.id === "door")!.approach;
  const go=async(scene:"garden"|"room",door=false)=>{
    const leavingHome = world.scene === "room" && scene === "garden";
    if (door) {
      const exit = world.config.spots.find(spot => spot.id === "door")!;
      world.switchScene(world.scene, exit.approach);
      world.canvas.focus({preventScroll:true});
    }
    const from = {...world.player};
    if (door) { key("e"); key("e",false); } else q('[data-scene="'+scene+'"]').click();
    if (leavingHome) {
      let sawWalk = false;
      await wait(() => {
        const {player,config} = world;
        expect(canStand(player,config.walls,config.bounds,config.floor,config.surfaces), "送别途中穿过了家具");
        if (Math.hypot(player.x-from.x,player.y-from.y)>4 && Math.hypot(player.x-mat.x,player.y-mat.y)>4) sawWalk = true;
        return words("呜…呜呜");
      });
      expect(world.scene==="room" && world.player.x===mat.x && world.player.y===mat.y, "狐狸送别时芙芙没有到门垫");
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches && Math.hypot(from.x-mat.x,from.y-mat.y)>40)
        expect(sawWalk, "导航送别缺少芙芙步行到门口的过程");
    }
    await wait(()=>world.scene===scene && !world.paused);
  };
  world.switchScene("room",bassStand.spot.approach);
  q('.scene-nav [data-scene="room"]').click();
  q('.scene-nav [data-scene="room"]').click();
  expect(!world.paused && world.player.x === bassStand.spot.approach.x && world.player.y === bassStand.spot.approach.y,
    "重复点击当前地图导航不应重置位置或启动转场");
  await go("garden");
  for(let i=0;i<2;i++){
    await go("room",i===1);expect(words("嗷呜！") && state().roomFox.missed===i,"正常欢迎或计数错误");
    await go("garden", i === 1);expect(state().roomFox.missed===i+1,"离开没有结算");
  }
  await world.prepareScene("challenge");
  const drawEnvironment = world.onEnvironment;
  let firstRoomPose: string | null | undefined;
  world.onEnvironment = (context, time) => {
    if (world.scene === "room" && firstRoomPose === undefined)
      firstRoomPose = world.restState?.kind ?? null;
    drawEnvironment(context, time);
  };
  try {
    world.switchScene("challenge",scenes.challenge.hazards[0]);
    await wait(() => firstRoomPose !== undefined && !q(".bed-note").hidden);
  } finally {
    world.onEnvironment = drawEnvironment;
  }
  expect(firstRoomPose === "lying", "复活后第一帧没有直接显示床上的躺姿");
  expect(state().achievements.earned.includes("bed-note"),"陷阱复活便签展开后没有盖章");
  expect(q(".bed-note small").textContent?.includes("起身"),"床上的便签没有提示如何起身");
  expect(bubble.hidden && state().roomFox.waitingForNote,"小狐狸抢在便签之前问候");
  q(".note-close").click();
  await wait(()=>words("嗷呜！") && !state().roomFox.waitingForNote);
  world.standUp();
  q(".bed-note-pin").click();
  expect(!q(".bed-note").hidden && q(".bed-note small").textContent?.includes("收起便签"),"站着重读便签仍然提示起身");
  q(".note-close").click();
  await go("garden");expect(state().roomFox.missed===3,"复活重复计数");
  await go("room");expect(bubble.hidden,"第四次仍主动欢迎");
  world.visit(foxNook.id);await wait(()=>words("嗷呜！！呜呜！！") && state().roomFox.rebuffed);
  expect(!state().achievements.earned.includes("fox-peace") && !state().achievements.earned.includes("fox"),"狐狸拒摸时过早盖章");
  await go("garden");await go("room");expect(!state().roomFox.rebuffed,"出门没有中断安抚");
  world.visit(foxNook.id);await wait(()=>state().roomFox.rebuffed);
  key("e",true);key("e",false);expect(words("嗷～嗷呜") && state().roomFox.missed===0,"第二次安抚没有和好");
  expect(["fox", "fox-peace"].every(id=>state().achievements.earned.includes(id)),"两次独立安抚后没有盖上狐狸徽章");
  const before=JSON.stringify(state().roomFox), prepare=world.prepareScene.bind(world);
  world.prepareScene=()=>Promise.reject(Error("fixture: map unavailable"));
  try {
    q('[data-scene="garden"]').click();
    await wait(()=>!world.paused && q(".toast").textContent?.includes("暂未载入")===true);
    expect(world.scene==="room" && JSON.stringify(state().roomFox)===before,"加载失败却结算了探访");
  } finally {world.prepareScene=prepare;}
  await go("garden");
  await go("room");
  q(".reset-button").click();q(".reset-confirm").click();
  expect(state().roomFox.visit==="none" && state().roomFox.missed===0,"清档残留情绪");
  expect(!state().achievements.earned.length && !state().achievements.facts.length,"清档保留了旧狐狸或便签徽章");
  log("门口送别、三次漏摸、复活延迟问候、第四次沉默、两次安抚、失败切图和清档均通过");
}));
q("#check-arcade-frame").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  const hud=q(".arcade-hud"), scene=q(".scene-wrap");
  const nextFrame=()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
  for (const [id, game] of Object.entries(ARCADES)) {
    await world.prepareScene(game.scene);
    const spot=scenes[game.scene].spots.find(s=>s.id==="arcade-"+id)!;
    world.switchScene(game.scene,spot.approach);
    scene.scrollIntoView({block:"center",behavior:"instant"});
    await nextFrame();
    const frame=()=>{
      const a=world.canvas.getBoundingClientRect(), b=scene.getBoundingClientRect();
      const p=world.project(spot.approach), near=world.project({x:spot.approach.x+24,y:spot.approach.y+24});
      return [a.x,a.y,a.width,a.height,b.x,b.y,b.width,b.height,p.x,p.y,near.x,near.y,scrollY];
    };
    const initial=frame();
    expect(Math.abs(initial[2]-initial[3]*1.5)<1,"探索画布不是 3:2");
    const same=async(label:string)=>{
      await nextFrame();
      const current=frame();
      expect(current.every((n,i)=>Math.abs(n-initial[i])<1),game.title+" · "+label+"改变了画幅、镜头或页面位置");
    };
    world.onInteract(spot.id);
    expect(!hud.hidden && hud.dataset.game===id,"未能进入"+game.title);
    await same("入场");
    expect(hud.getBoundingClientRect().top>=scene.getBoundingClientRect().bottom-1,"操作栏挡住了棋盘");
    q<HTMLButtonElement>(".arcade-result-actions button").click();
    await same("开始");
    key("p"); expect(q(".arcade-status").textContent?.includes("暂停"),"未能暂停"); await same("暂停");
    key("p"); await same("恢复");
    if (id==="mines") {
      q<HTMLElement>(".mine-rules summary").click(); await same("展开规则");
      q<HTMLElement>(".mine-rules summary").click();
      q(".bag-toggle").click();
      expect(world.suspended && hud.closest("[inert]") && world.canvas.closest("[inert]") && !q(".bag-close").closest("[inert]"),"小游戏未暂停或背包一起被锁住");
      await same("整理背包");
      key("Escape"); await same("收起背包");
    }
    q(".arcade-close").click(); expect(hud.hidden,"退出后操作栏仍然显示");
    await same("退出");
  }
  log("小镇与遗迹七款游戏的入场、开始、暂停、恢复、退出均保持地图尺寸、3:2 画幅、像素缩放和视口位置");
}));
q("#check-astrolabe").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  await world.prepareScene("ruins");world.switchScene("ruins",southNotebook.approach);
  world.interact();
  expect(q(".activity-status").textContent?.includes("西廊"),"南阶手记没有方位线索");
  q(".activity-close").click();
  openKeepsakes();
  expect(!document.querySelector("[data-notebook]") && !state().residents.guardianInvited,"看过南阶线索就提前获得了手记");
  q(".bag-close").click();
  const firstRing = ringSpots[1];
  world.visit(firstRing.id); await wait(()=>!world.available(firstRing));
  const guardian = elderPlaces.ruins;
  world.visit(guardian.id); await wait(()=>q(".activity-actions").textContent?.includes("什么尝试") === true);
  chooseActivity("什么尝试"); q(".activity-close").click();
  expect(!state().residents.guardianInvited,"中断邀请却领到了手记");
  world.visit(guardian.id); await wait(()=>q(".activity-actions").textContent?.includes("什么尝试") === true);
  chooseActivity("什么尝试"); chooseActivity("好，我去试一下");
  expect(state().residents.guardianInvited,"接受守护者邀请没有存下赠书记录");
  chooseActivity(actionOption("翻开遗迹手记"));
  expect(q('.ruin-journal [data-ring="star"]').dataset.found==="true","领书前拾到的星纹环没有补入拓印");
  const readingAt = { ...world.player };
  const forwardPage = () => {
    key("ArrowRight", true, document.activeElement!);
    key("ArrowRight", false, document.activeElement!);
  };
  forwardPage(); forwardPage();
  expect(q(".ruin-journal").querySelectorAll("details").length===2,"缺少可翻看的两条解法");
  expect(world.player.x===readingAt.x && world.player.y===readingAt.y, "翻页挪动了地图上的人物");
  q("[data-keepsakes]").click();
  expect(!q<HTMLButtonElement>("[data-notebook]").disabled && !document.querySelector(".ruin-journal"),"合书没有返回可操作的纪念物页");
  q(".bag-close").click();
  for(const spot of [ringSpots[0],ringSpots[2]]) {
    world.visit(spot.id); await wait(()=>!world.available(spot));
    const book = readJournal(0);
    expect(book.querySelectorAll('[data-ring][data-found="true"]').length===state().astrolabe.found.length,"拓印数没有更新");
    q(".bag-close").click();
  }
  expect(readJournal(1).querySelectorAll('[data-seal][data-earned="true"]').length===2,"寻物的两枚印章不正确");
  q(".bag-close").click();
  log("南阶指路、守护者赠书与中途退出正常，先拾的星纹环也出现在背包的拓印页");
  const action=(prefix: string) => chooseActivity("⌈" + prefix);
  world.visit(moonPlate.id);await wait(()=>q(".activity-actions").textContent?.includes("装入三枚")===true);
  action("装入"); action("转内环"); expect(state().astrolabe.turns[0]===2,"转环没有立即存下");
  q(".activity-close").click();world.interact();
  for(const [name,n] of [["内",2],["中",2],["外",1]] as const) for(let i=0;i<n;i++) action("转"+name);
  readJournal(1);
  expect(q('[data-seal="plate"]').dataset.earned==="true","星盘印章没有解锁");
  q(".bag-close").click();action("沿光纹");
  await wait(()=>q(".activity-actions").textContent?.includes("转上镜")===true);
  action("转下镜");action("转下镜");action("转上镜");
  readJournal(1);expect(q('[data-seal="light"]').dataset.earned==="false","光路错误也提前发奖");q(".bag-close").click();
  action("转下镜");
  const bag=readInventory(localStorage.getItem(INVENTORY_KEY));
  readJournal(1);
  expect(q('[data-seal="light"]').dataset.earned==="true" && bag.owned.includes("echoBrooch") && !bag.equipped.body,"胸针没有进真实背包或被自动佩戴");
  expect(!state().echoes.listened && q('[data-seal="radio"]').dataset.earned==="false","星盘支线误解锁旧电波");
  q(".bag-close").click();
  q(".activity-close").click(); world.visit(mirrorSpots[1].id);
  await wait(()=>!q(".activity-hud").hidden && q(".activity-status").textContent?.includes("已收进你的背包")===true);
  expect(readInventory(localStorage.getItem(INVENTORY_KEY)).owned.filter(id=>id==="echoBrooch").length===1,"重复互动发出第二枚胸针");
  log("错向可修正，已调好的光路解锁胸针一次，旧电波与小游戏仍是独立进度");
}));
q("#check-ruins").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  await placeOnMap("town", townEchoGate.approach);
  key("ArrowUp"); await wait(()=>world.scene==="ruins" && !world.paused); key("ArrowUp",false);
  expect(!world.available(echoPool) && q("#location-name").textContent?.includes("回声遗迹"),"回声遗迹入口或秘密初始状态有误");
  log("步行穿过东北旧矿场的山洞，安全落在遗迹南阶");
  const action=(title:string)=>{
    const button=[...document.querySelectorAll<HTMLButtonElement>(".activity-actions button")].find(b=>b.textContent===actionOption(title));
    expect(button,"缺少祭坛操作："+title);button!.click();
  };
  world.visit(echoAltar.id); await wait(()=>q(".activity-status").textContent?.includes("石刻 0/3")===true);
  expect(!q(".activity-actions").textContent?.includes("轻敲"),"空拓本提前开放解谜"); action("离开祭坛");
  for(const id of ["snake","mines","miner"]) {
    world.visit("arcade-"+id); await wait(()=>!q(".arcade-hud").hidden);
    expect(q(".arcade-hud").dataset.setting==="ruins" && !!q(".echo-inscription").textContent,"石室试炼没有对应拓本");
    q<HTMLButtonElement>(".arcade-result-actions button").click();
    expect(q(".arcade-controls").hidden===false,"遗迹试炼不能开始");
    key("Escape"); key("Escape",false);
  }
  expect(state().echoes.found.length===3 && state().echoes.played===0,"三间石室没有分别记录");
  expect(state().astrolabe.found.length===0,"进入试炼不应自动取得星盘环");
  log("三间石室均能沿石地走到，原地启动与退出游戏，未通关也能抄录三条线索");
  world.visit(echoAltar.id); await wait(()=>q(".activity-actions").textContent?.includes("轻敲")===true);
  key("ArrowDown"); await wait(()=>q(".activity-hud").hidden); key("ArrowDown",false);
  expect(state().echoes.played===0, "走出祭坛时意外奏响了符号");
  world.visit(echoAltar.id); await wait(()=>q(".activity-actions").textContent?.includes("轻敲")===true);
  action("轻敲「叶」"); action("轻敲「星」"); expect(state().echoes.played===1,"错音丢失已奏的音");
  action("轻敲「铃」"); action("轻敲「星」");
  expect(world.available(echoPool) && state().echoes.played===3,"正确旋律没有唤醒听月泉");
  action("去水边看看"); await wait(()=>state().echoes.listened);
  expect(q(".activity-status").textContent?.includes("365"),"彩蛋内容未显示");
  action("再听一遍收音机里的晚安"); action("离开水边的收音机");
  world.visit(elderPlaces.ruins.id); await wait(()=>q(".activity-actions").textContent?.includes("什么尝试")===true);
  chooseActivity("什么尝试"); chooseActivity("好，我去试一下"); q(".activity-close").click();
  log("祭坛保留错音前的进度，三音唤醒水中电台，周年彩蛋可重听");
  world.visit(ruinsExit.id); await wait(()=>world.scene==="town" && !world.paused);
  expect(Math.hypot(world.player.x-townEchoGate.approach.x,world.player.y-townEchoGate.approach.y)<2,"没有回到旧矿场洞口");
  const townBook = readJournal(1);
  expect(q('[data-seal="radio"]').dataset.earned==="true" && townBook.querySelectorAll('[data-seal][data-earned="true"]').length===1,
    "回到小镇后没有在书中看到此前获得的收听员印章");
  q(".bag-close").click();
  log("南阶可原路返回，取得手记后在小镇也可翻看此前的收听员印章");
}));
q("#check-lanes").addEventListener("click",()=>void run(async()=>{
  if(!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click(); // This fixture owns an isolated save.
  const photos=q("#lane-photos");
  photos.innerHTML="<h2>芙芙的小世界 · 场景实拍</h2><div class=\"tiles\"></div>";
  const capture=async(title:string,cx:number,cy:number,w:number)=>{
    await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
    const pos=world.project({x:cx,y:cy}), zoom=world.project({x:cx+1,y:cy}).x-pos.x;
    const ratio=world.canvas.width/600, h=w*108/176;
    const sx=Math.max(0,Math.min(600-w*zoom,pos.x-w*zoom/2)), sy=Math.max(0,Math.min(400-h*zoom,pos.y-h*zoom/2));
    const el=document.createElement("figure"),canvas=document.createElement("canvas"),cap=document.createElement("figcaption");
    canvas.width=352; canvas.height=216;
    canvas.getContext("2d")!.drawImage(world.canvas,sx*ratio,sy*ratio,w*zoom*ratio,h*zoom*ratio,0,0,352,216);
    cap.textContent=title; el.append(canvas,cap); photos.querySelector(".tiles")!.append(el);
  };
  const clickAt=(x:number,y:number)=>{
    const p=world.project({x,y}), b=world.canvas.getBoundingClientRect();
    world.canvas.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,button:0,clientX:b.left+p.x*b.width/600,clientY:b.top+p.y*b.height/400}));
  };
  world.switchScene("room",bassStand.spot.approach);
  clickAt(bassStand.x,bassStand.y-29);
  await wait(()=>!q(".bass-hud").hidden);
  q<HTMLButtonElement>('[data-string="0"]').click(); key("2");key("2",false);
  expect(q(".bass-count").textContent==="已弹 2 / 16","乐谱没有收到鼠标和键盘拨弦");
  key("Escape"); key("Escape",false);
  await capture("晚安小屋 · 窗边的白色贝斯",403,92,146);
  log("点琴身打开周年琴谱，鼠标和键盘都能跟弹，Esc 返回原地");
  const flower=rainbowFlowers[0];
  await placeOnMap("garden", flower.approach);
  await capture("周年庭院 · 茶桌旁的七色小花",flower.x+6,flower.y-13,115);
  clickAt(flower.x,flower.y-8); await wait(()=>state().rainbowFlowers.includes(flower.id));
  const routeGate=(id:typeof townGates[number]["id"])=>townGates.find(g=>g.id===id)!;
  const south=routeGate("town-gate"), townSouth=routeGate("town-return");
  const bridge=routeGate("north-town-gate"), stairs=routeGate("town-north-return");
  const lane=routeGate("garden-gate");
  world.switchScene("garden",south.approach);
  await capture("花园南门 · 穿过花拱门前往小镇",south.x-29,south.y-29,191);
  const reached=async(g: typeof townGates[number])=>{
    try { await wait(()=>world.scene===g.scene && !world.paused); } catch {
      throw new Error("未抵达 "+g.id+"；当前 "+world.scene+" "+world.player.x+","+world.player.y+"；"+q(".toast").textContent);
    }
    expect(Math.hypot(world.player.x-g.approach.x,world.player.y-g.approach.y)<1,"入口两端没有配对到相应落脚点："+g.id);
  };
  const walkUntil=async(direction:string, arrived:()=>Promise<void>)=>{
    key(direction); try { await arrived(); } finally { key(direction,false); }
  };
  await walkUntil("ArrowDown",()=>reached(townSouth));
  await capture("小镇南街 · 池塘边的回程门",townSouth.x,townSouth.y-22,180);
  world.interact(); await reached(south);
  world.switchScene("garden",lane.approach);
  clickAt(lane.x,lane.y);
  await wait(()=>world.scene==="challenge" && !world.paused);
  const courageGate=world.config.spots.find(s=>s.id===lane.exit)!;
  expect(Math.hypot(world.player.x-courageGate.approach.x,world.player.y-courageGate.approach.y)<1,"右侧小路没有到达勇气花园南门");
  await walkUntil("ArrowDown",()=>reached(lane));
  world.switchScene("garden",bridge.approach);
  await capture("东北木桥 · 沿溪去北街",bridge.x-34,bridge.y+12,180);
  const sign=gateSignFoot(bridge);
  clickAt(sign.x,sign.y-20); await reached(stairs);
  await walkUntil("ArrowUp",()=>reached(bridge));
  log("南门往返小镇南街，右侧弯石径往返勇气花园，东北木桥往返小镇北街");
  for(const f of rainbowFlowers) if(!state().rainbowFlowers.includes(f.id)) {
    await placeOnMap(f.scene, f.approach); world.interact();
  }
  world.switchScene("garden",meadowGate.approach); world.interact(); await insideMeadow();
  await capture("夜间花海 · 月芽传送阵",83,224,146);
  await walkUntil("ArrowLeft",()=>wait(()=>world.scene==="garden" && !world.paused));
  expect(Math.hypot(world.player.x-meadowGate.approach.x,world.player.y-meadowGate.approach.y)<1,"踏入阵心没有回到七色传送阵旁");
  log("月芽传送阵不会在落地时触发；走入阵心才返回庭院七色传送阵旁");
}));
q("#check-bass").addEventListener("click",()=>void run(async()=>{
  if(!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  world.switchScene("room",bassStand.spot.approach);
  const pos=world.project({x:bassStand.x,y:bassStand.y-28}), rect=world.canvas.getBoundingClientRect();
  const sceneRect=world.canvas.parentElement!.getBoundingClientRect();
  const sameRoomFrame=()=>{
    const canvas=world.canvas.getBoundingClientRect(), scene=world.canvas.parentElement!.getBoundingClientRect();
    const note=world.project({x:bassStand.x,y:bassStand.y-28});
    expect(Math.abs(canvas.width-rect.width)<1 && Math.abs(canvas.height-rect.height)<1 &&
      Math.abs(scene.width-sceneRect.width)<1 && Math.abs(scene.height-sceneRect.height)<1 &&
      Math.abs(canvas.width-canvas.height*1.5)<1 && note.x===pos.x && note.y===pos.y,"演奏改变了画面比例、尺寸或小屋镜头");
  };
  const pointer={bubbles:true,pointerType:"mouse",clientX:rect.left+pos.x*rect.width/600,clientY:rect.top+pos.y*rect.height/400};
  world.canvas.dispatchEvent(new PointerEvent("pointermove",pointer));
  expect(world.canvas.hasAttribute("data-pointable"),"琴身没有显示互动指针");
  world.canvas.dispatchEvent(new PointerEvent("pointerdown",{...pointer,button:0})); await wait(()=>!q(".bass-hud").hidden);
  sameRoomFrame();
  const score=q(".bass-hud").getBoundingClientRect();
  expect(score.left>=rect.left && score.right<=rect.right+1 && score.top>=rect.top && score.bottom<=rect.bottom+1,"琴谱超出小屋画面");
  q<HTMLButtonElement>('[data-string="3"]').click(); expect(q(".bass-count").textContent==="已弹 0 / 16","弹错不该推进");
  q(".bass-listen").click(); expect(q(".bass-hud").dataset.mode==="demo","示范没有开始");
  q(".bag-toggle").click(); expect(!q(".inventory-panel").hidden && world.suspended && q(".bass-hud").dataset.mode==="practice","背包未暂停示范");
  key("Escape"); expect(!world.suspended && !q(".bass-hud").hidden,"合上背包后曲谱没有恢复");
  for(const n of bassScore) q<HTMLButtonElement>('[data-string="'+n.string+'"]').click();
  expect(state().bassSongPlayed && q(".bass-hud").dataset.mode==="complete","鼠标演奏没有赠曲");
  q(".bass-again").click();
  for(const n of bassScore) {const k=String(n.string+1); key(k);key(k,false);}
  expect(q(".bass-count").textContent==="已弹 16 / 16","纯键盘未能完成");
  key("Escape");key("Escape",false); expect(q(".bass-hud").hidden && !world.paused,"收谱后仍然锁住地图");
  sameRoomFrame();
  log("点琴身、错弦、示范、打开背包再返回、全鼠标与全键盘各弹完 16 音、赠曲本机记录均正常");
  const dbg=(cmd:string)=>q<HTMLButtonElement>('[data-debug="'+cmd+'"]');
  const openDebug = () => { if (q("#game-debug-panel").hidden) q(".debug-trigger").click(); };
  openDebug(); expect(dbg("wardrobe").getAttribute("aria-pressed")==="false","试穿应默认关闭");
  dbg("wardrobe").click(); expect(dbg("wardrobe").getAttribute("aria-pressed")==="true","试穿开关没有切换");
  dbg("wardrobe").click(); dbg("flower-door").click();expect(world.canEnter("meadow") && state().rainbowFlowers.length===0,"传送阵预览更改了采集进度");
  dbg("flower-door").click(); expect(!world.canEnter("meadow"),"传送阵预览没有关闭");
  dbg("map:town").click(); await wait(()=>world.scene==="town" && !world.suspended);
  const photos=q("#town-samples");photos.replaceChildren();
  const rosters=new Set<string>();
  for(const [phase,label] of [["dawn","清晨"],["day","白昼"],["dusk","黄昏"],["night","星夜"]] as const) {
    openDebug();dbg("time:"+phase).click();
    const residents=world.config.spots.map(s=>s.id).filter(id=>id.startsWith("npc-")).sort();
    const expected=TOWN_NPCS.filter(npc=>residentTownScene(npc.id,phase)==="town").map(npc=>"npc-"+npc.id).sort();
    expect(!world.suspended && !q("#game-debug-panel").hidden && residents.join(",")===expected.join(","),
      label+"小镇街面名单有误，应为 "+expected.join("、")+"，实为 "+residents.join("、"));
    rosters.add(residents.join(","));
    q(".debug-close").click();
    await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
    const cell=document.createElement("figure"), picture=document.createElement("canvas"), cap=document.createElement("figcaption");
    picture.width=300;picture.height=200;picture.getContext("2d")!.drawImage(world.canvas,0,0,300,200);
    cap.textContent=label;cell.append(picture,cap);photos.append(cell);
    expect(q(".time-pill").dataset.phase===phase,"小镇时段错误");
  }
  expect(rosters.size===4,"小镇四个时段的居民名单没有切换");
  q(".debug-trigger").click();dbg("time:auto").click();q(".debug-close").click();
  for (const [id, { scene }] of Object.entries(townInteriors)) {
    openDebug();
    const destination = dbg("map:" + id);
    expect(destination?.textContent === scene.title, "调试地图缺少室内入口：" + scene.title);
    destination.click();
    await wait(() => world.scene === id && !world.paused && !world.suspended);
    expect(world.player.x === scene.spawn.x && world.player.y === scene.spawn.y,
      "调试室内落点错误：" + scene.title);
  }
  openDebug(); dbg("map:town").click();
  await wait(() => world.scene === "town" && !world.paused && !world.suspended);
  log("调试地图定位可从街道直达室内、在七栋室内间切换，并返回小镇街道");
  const board=world.canvas.parentElement!; board.scrollIntoView({block:"center",behavior:"instant"});
  const sy=scrollY;
  world.switchScene("town",scenes.town.spots.find(s=>s.id==="arcade-hop")!.approach);
  world.interact();world.onAction(true);world.onAction(false);
  await new Promise(r=>setTimeout(r,450));
  expect(Math.abs(scrollY-sy)<3,"打开或开始小游戏后页面被滚动："+sy+" → "+scrollY);
  const sy2=scrollY;q(".bag-toggle").click();const b=q(".inventory-panel").getBoundingClientRect(), map=board.getBoundingClientRect();
  expect(!q(".inventory-panel").hidden && b.top>=map.top-1 && b.bottom<=map.bottom+1 &&
    b.left>=map.left-1 && b.right<=map.right+1 && Math.abs(scrollY-sy2)<3,"背包没有完整显示在游戏画面中或打开时页面滚动了");
  key("Escape"); expect(!q(".arcade-hud").hidden && !world.suspended,"背包关闭后小游戏未恢复");
  expect(Math.abs(scrollY-sy2)<3,"收起背包后没有回到打开前的视口");
  // Leave room below the fixture to scroll the open backpack almost entirely offscreen.
  const spacer=document.createElement("div");spacer.style.height="100vh";document.body.append(spacer);
  try {
    q(".bag-toggle").click();
    window.scrollBy({top:world.canvas.getBoundingClientRect().bottom-4,behavior:"instant"});
    const edge=world.canvas.getBoundingClientRect();
    expect(edge.bottom>0 && edge.bottom<8,"没有将棋盘滚到只剩几像素可见");
    key("Escape");
    const restored=world.canvas.getBoundingClientRect();
    const visible=Math.min(restored.bottom,innerHeight)-Math.max(restored.top,0);
    expect(visible>=Math.min(restored.height,innerHeight)*.8,"收起背包后仍只看得到棋盘的边缘");
  } finally {spacer.remove();}
  key("Escape");
  log("调试试穿、传送阵预览与真实存档相互独立；小镇四时段、跳台开局不滚动、小游戏内打开背包均通过");
}));
q("#camp-preview").addEventListener("click",()=>void run(async()=>{
  if (!q(".intro-screen").hidden && world.paused) await start();
  for (const flower of rainbowFlowers) {
    if (state().rainbowFlowers.includes(flower.id)) continue;
    await placeOnMap(flower.scene, flower.approach);
    world.interact();
  }
  q('[data-scene="meadow"]').click(); await insideMeadow();
  world.switchScene("meadow",{x:232,y:227});
  world.canvas.scrollIntoView({block:"center"});
  world.canvas.focus({preventScroll:true});
  log("营地实景，可直接点草地上的星星、营火或星光瓶");
}));
// Meter the game's own media elements. The graph stays entirely inside this QA page.
let meterContext: AudioContext | undefined;
const meters=new WeakMap<HTMLAudioElement,AnalyserNode>();
q("#check-sound").addEventListener("click",()=>void run(async()=>{
  meterContext ??= new AudioContext();
  await meterContext.resume();
  if(!q(".intro-screen").classList.contains("dismissed")) await start();
  const speaker=q<HTMLButtonElement>(".sound-toggle");
  const lower=q<HTMLButtonElement>(".volume-down");
  const raise=q<HTMLButtonElement>(".volume-up");
  const level=q<HTMLOutputElement>(".volume-value");
  const volumeTools=q(".window-bar .volume-tools");
  expect(volumeTools && [speaker,lower,level,raise].every(control=>volumeTools.contains(control)) &&
    !q(".scene-nav").querySelector(".volume-tools"),"总音量控件应与画面上方的小喇叭放在一起");
  if(state().muted) speaker.click();
  if(state().bgm) q(".music-toggle").click();
  const effects=q<HTMLButtonElement>(".window-tools .effects-toggle");
  expect(!!effects && !q("#game-help").contains(effects),"独立音效开关应在画面上方，不应藏在说明里");
  if(state().sound) effects.click();
  expect(!state().sound && effects.getAttribute("aria-pressed")==="false","音效按钮未关闭互动音效");
  effects.click();
  expect(state().sound && effects.getAttribute("aria-pressed")==="true","音效按钮未恢复互动音效");
  const beforeMute=state();
  speaker.click();
  world.switchScene("room",bassStand.spot.approach); world.interact();
  const voice=q<HTMLButtonElement>(".bass-voice");
  const tip=q(".bass-muted-tip");
  const tracks=[...document.querySelectorAll<HTMLAudioElement>(".bass-hud audio")];
  const muted=state();
  expect(muted.muted && !muted.bgm && muted.sound && muted.bassSound===beforeMute.bassSound &&
    muted.volume===beforeMute.volume,"总静音改变了独立声音设置");
  expect(tracks.some(t=>t.hasAttribute("data-bass-demo")) && tracks.some(t=>t.hasAttribute("data-bass-note")) &&
    tracks.every(t=>t.muted),"总静音漏掉了实际琴弦或示范音轨");
  expect(!tip.hidden && tip.textContent?.includes("右上角") && voice.disabled,"静音进琴谱时缺少恢复声音的提示");
  for(const note of bassScore) q<HTMLButtonElement>(`[data-string="${note.string}"]`).click();
  expect(state().bassSongPlayed && q(".bass-hud").dataset.mode==="complete" && tracks.every(t=>t.paused),"静音练习不能完成周年曲或仍在播放声音");
  q(".bass-again").click();
  speaker.click();
  const restored=state();
  expect(!restored.muted && restored.bgm===beforeMute.bgm && restored.sound===beforeMute.sound &&
    restored.bassSound===beforeMute.bassSound && restored.volume===beforeMute.volume,"恢复喇叭后没有保留原混音");
  if(!restored.bassSound || restored.volume===0) voice.click();
  for(let step=0;step<11 && !lower.disabled;step++) lower.click();
  expect(lower.disabled && level.value==="0%","调至最低音量后按钮或百分比没有更新");
  expect(!q(".bass-muted-tip").hidden && q(".bass-muted-tip").textContent?.includes("总音量为零"),"琴谱没有解释总音量为零");
  q(".bass-voice").click();
  expect(q(".bass-muted-tip").hidden && state().volume===.45,"一键恢复总音量失败");
  raise.click();
  expect(state().volume===.55 && level.value==="55%","提高总音量后存档与显示不一致");
  lower.click();
  expect(state().volume===.45 && level.value==="45%","降低总音量后存档与显示不一致");
  const measure=async(audio:HTMLAudioElement,trigger:()=>void,label:string)=>{
    let meter=meters.get(audio);
    if(!meter) {
      meter=meterContext!.createAnalyser(); meter.fftSize=4096;
      meterContext!.createMediaElementSource(audio).connect(meter).connect(meterContext!.destination);
      meters.set(audio,meter);
    }
    const wave=new Float32Array(meter.fftSize); let peak=0;
    trigger();
    await wait(()=>{meter.getFloatTimeDomainData(wave);for(const s of wave) peak=Math.max(peak,Math.abs(s));
      return !audio.muted && audio.currentTime>0 && peak>.008;},10000);
    log(label+"：媒体实际前进，输出峰值 "+peak.toFixed(3));
  };
  for(const [index,pitch] of [31,35,38,43].entries()) {
    const audio=q<HTMLAudioElement>('[data-bass-note="'+pitch+'"]');
    await measure(audio,()=>{if(index%2) {key(String(index+1));key(String(index+1),false);}
      else q<HTMLButtonElement>('[data-string="'+index+'"]').click();},["E 弦","A 弦","D 弦","G 弦"][index]);
  }
  const demo=q<HTMLAudioElement>("[data-bass-demo]");
  await measure(demo,()=>q(".bass-listen").click(),"完整周年示范");
  await wait(()=>demo.currentTime>1.6 && q(".bass-phrase .current strong").textContent!=="窗");
  speaker.click();
  expect(state().muted && demo.muted && tracks.every(t=>t.muted) && !tip.hidden && voice.disabled,"播放示范时总静音未立即生效");
  speaker.click();
  expect(!state().muted && !demo.muted && tip.hidden && !voice.disabled,"解除总静音后琴谱没有恢复");
  q(".bass-voice").click(); expect(demo.muted && !q(".bass-muted-tip").hidden,"示范没有响应琴声静音");
  q(".bass-voice").click(); expect(!demo.muted,"示范没有恢复声音");
  q(".bass-leave").click(); expect(demo.paused,"离开琴谱后仍然播放");
  log("静音进琴谱可完成周年曲，播放示范时可随时静音与恢复，音符按钮和琴声偏好均保留");
}));
q("#check-market").addEventListener("click",()=>void run(async()=>{
  if(!q(".intro-screen").classList.contains("dismissed")) await start();
  q(".reset-button").click(); q(".reset-confirm").click();
  await placeOnMap("town", {x:572,y:644});
  key("ArrowLeft");try{await wait(()=>world.player.x<=518);}finally{key("ArrowLeft",false);}
  expect(world.player.y===644,"没有跨过南侧路沿");
  const moon=rabbitPlatforms[1];
  const rect=world.canvas.getBoundingClientRect(),pos=world.project({x:moon.x,y:moon.y-22});
  world.canvas.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,button:0,
    clientX:rect.left+pos.x*rect.width/600,clientY:rect.top+pos.y*rect.height/400}));
  await wait(()=>!q(".arcade-hud").hidden);
  expect(q(".arcade-title").textContent==="月兔跳一跳","未能从主街进入月兔台");
  q(".arcade-close").click(); log("方向键从主街跨过路沿，点击月牙跳台后进入跳一跳");
  const orange=rainbowFlowers[1];await placeOnMap(orange.scene,orange.approach);world.interact();
  expect(state().rainbowFlowers.includes("prism-calendula"),"橙色金盏菊没有正常采集");
  const wreath=scenes.garden.spots.find(s=>s.id==="wreath")!;
  world.switchScene("garden",wreath.approach);world.interact();
  await wait(()=>q(".activity-status").textContent?.includes("捡到一顶花环")===true);
  q(".activity-close").click();
  if(!state().muted) q(".sound-toggle").click();
  const prefs=state(), bag=localStorage.getItem("fufu-souvenirs-v1");
  expect(bag?.includes("wreath") && !!landing(),"清档验收缺少真实收藏或位置存档");
  const debug=(cmd:string)=>q<HTMLButtonElement>('[data-debug="'+cmd+'"]');
  q(".debug-trigger").click(); q<HTMLDetailsElement>(".debug-storage").open=true;
  debug("erase").click();debug("keep").click();
  expect(localStorage.getItem("fufu-souvenirs-v1")===bag && state().rainbowFlowers.includes(orange.id),"取消也清空了存档");
  debug("erase").click();debug("confirm-erase").click();
  await wait(() => world.scene === "room" && !q(".intro-screen").classList.contains("dismissed"));
  expect(!landing() && !state().rainbowFlowers.length && !localStorage.getItem("fufu-souvenirs-v1"),"清档仍有收藏或旧位置");
  expect(world.scene==="room" && world.paused && !q(".intro-screen").classList.contains("dismissed"),"清档没有回到开始页");
  expect(!q("#game-debug-panel").hidden, "清档后调试面板应保持打开");
  const empty=state(); expect(empty.muted===prefs.muted && empty.volume===prefs.volume && empty.bgm===prefs.bgm && empty.sound===prefs.sound && empty.bassSound===prefs.bassSound,"清档丢失声音设置");
  log("取消保留金盏菊和背包；确认清空后开始页、收集、位置及音量设置均正确");
}));
q("#recheck").addEventListener("click",()=>{sessionStorage.setItem(space+"reload","1");location.reload();});
if (sessionStorage.getItem(space+"reload")) {
  sessionStorage.removeItem(space+"reload");
  void run(async()=>{
    await wait(()=>!q<HTMLButtonElement>(".enter-button").disabled);
    const p=JSON.parse(sessionStorage.getItem(space+"expected") || "null");
    expect(world.paused && q(".enter-button").textContent?.includes("继续上次的冒险") && q(".intro-screen small").textContent?.includes("花海"),"读档前没有在开始页等候点击继续");
    await start();
    await insideMeadow();
    expect(p && world.player.x===p.x && world.player.y===p.y,"继续冒险后没有回到原来站立的草地");
    log("刷新后从「继续上次的冒险」进入花海，精确恢复上次站立位置");
    expect(state().rainbowFlowers.length===7 && !q<HTMLButtonElement>('[data-scene="meadow"]').hidden,"读档未恢复七花入口");
    expect(state().bedNoteUnlocked,"便签解锁没有保存在本机");
    await placeOnMap("challenge", scenes.challenge.hazards[2]);
    await wait(()=>world.scene==="room" && !q(".bed-note").hidden);
    log("已解锁便签的旧存档再次触发陷阱，也会自动展信");
    q(".note-close").click(); q(".stand-up").click();
    await world.prepareScene("ruins");
    world.switchScene("ruins",scenes.ruins.spots.find(s=>s.id==="arcade-mines")!.approach);
    world.onInteract("arcade-mines");
    expect((state().arcadeBests.mines ?? 0)>0 && q(".arcade-score strong").textContent==="0" &&
      q(".arcade-score span").textContent?.includes("最高 "+state().arcadeBests.mines),"新一局没有保留之前实际打出的最高分");
    log("新一局扫雷从零开始，分数牌仍显示刷新前打出的个人最高分");
    key("Escape"); key("Escape",false);
    q('[data-scene="meadow"]').click(); await insideMeadow();
    expect(state().creditStars.length>=producers.length-1,"刷新后落星进度丢失");
    for (const p of producers.filter(p=>state().creditStars.includes(p.id)))
      expect(!world.available(meadowSpot(p.id)), "读档后星星重新出现");
    for (const remaining of producers.filter(person => !state().creditStars.includes(person.id))) await collectStar(remaining);
    const jar=meadowSpot("meadow-jar");
    world.switchScene("meadow",jar.approach); world.interact(); checkBottleCollection();
    for(const p of producers) {
      selectBottleStar(p);
    }
    checkBottleQuietEffects();
    closeStarBottle();
    log("刷新后继续拾齐全部落星，星光瓶独立收藏页可点选每一位制作人的星星并重读寄语");
  });
}

// Browser QA drives the same app without sharing the real homepage's storage.
// Expose only test state/position helpers; all interactions use real UI or E.
Object.assign(window, { contentQA: {
  ready: () => !!world && !q<HTMLButtonElement>(".enter-button").disabled,
  catalogue: () => producers.map(person => ({...person})),
  snapshot: () => ({scene:world.scene, player:{...world.player}, facing:world.facing,
    presentation:world.getActorPresentation(), equipment:{...world.equipment}, paused:world.paused,
    suspended:world.suspended, activeCue:world.activeCueId, rest:world.restState && {...world.restState}, progress:state(),
    canvas:world.canvas.getBoundingClientRect().toJSON(), scrollY,
    focused:document.activeElement===world.canvas ? "canvas" : (document.activeElement as HTMLElement)?.className}),
  async visit(scene: Parameters<World["switchScene"]>[0], id?: string, at?: {x: number; y: number}) {
    closeStarReader(); closeStarBottle();
    await world.prepareScene(scene);
    const config=scene==="town"?world.townMap:scenes[scene];
    if (id && !at && scheduledResident(id)) await arriveOnShift(world,scene,id);
    else world.switchScene(scene,at ?? (id?config.spots.find(s=>s.id===id)?.approach:config.spawn));
    world.setCueInput("keyboard");
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  },
  point(id: string) {
    const spot=world.config.spots.find(s=>s.id===id)!;
    const p=world.project({x:spot.x,y:interactionHitY(spot)}),r=world.canvas.getBoundingClientRect();
    return {x:r.left+p.x*r.width/600,y:r.top+p.y*r.height/400};
  },
  pointAt(x: number, y: number) {
    const p=world.project({x,y}),r=world.canvas.getBoundingClientRect();
    return {x:r.left+p.x*r.width/600,y:r.top+p.y*r.height/400};
  },
  async focusAt(x: number, y: number) {
    world.setFocus({ x, y }, .9);
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  },
  canvasImage: () => world.canvas.toDataURL(),
  checkBottleCollection,
  checkBottleQuietEffects,
  selectBottleStar: (id: string) => selectBottleStar(producers.find(person=>person.id===id)!),
} });
