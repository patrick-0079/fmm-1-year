import type { World } from "../src/world";
import { SAVE_KEY, readProgress } from "../src/core";
import { achievementDefinitions } from "../src/achievements";

/** Use only in the isolated exploration fixture; exercises the original controls and receipt boundaries. */
export async function verifyAchievementBook(world: World, log: (message: string) => void) {
  const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!;
  const earned = () => readProgress(localStorage.getItem(SAVE_KEY)).achievements.earned;
  const check = (ok: unknown, message: string) => { if (!ok) throw Error(message); };
  const wait = async (value: () => boolean, message: string) => {
    const deadline = performance.now() + 10000;
    while (!value()) {
      if (performance.now() > deadline) throw Error(message);
      await new Promise(resolve => setTimeout(resolve, 30));
    }
  };
  button(".reset-button").click();
  button(".reset-confirm").click();
  check(!document.querySelector(".achievement-book"), "徽章册默认展开");
  button(".enter-button").click();
  button(".bag-toggle").click();
  button('.bag-tabs [data-tab="keepsakes"]').click();
  const frame = world.canvas.getBoundingClientRect();
  button("[data-achievement-book]").click();
  const root = document.querySelector<HTMLElement>(".inventory-panel .achievement-book")!;
  check(root.checkVisibility() && !document.querySelector(":modal") && world.suspended, "背包未展开徽章纪念册或未暂停地图");
  check(root.querySelector(".achievement-count strong")?.textContent === "0 / " + achievementDefinitions.length, "新档的徽章数不正确");
  const position = { ...world.player };
  for (const chapter of ["daily", "letters", "games", "explore", "advanced"] as const) {
    const entries = achievementDefinitions.filter(entry => entry.chapter === chapter);
    button(`[data-book-chapter="${chapter}"]`).click();
    check(root.querySelectorAll(".achievement-grid [data-book-pick]").length === entries.length, chapter + " 徽章数量错误");
    check(document.activeElement === button(`[data-book-chapter="${chapter}"]`),
      "章节切换后键盘焦点丢失");
    for (const entry of entries) {
      const stamp = button(`[data-book-pick="${entry.id}"]`);
      check(stamp.textContent?.trim() === entry.name &&
        stamp.getAttribute("aria-label") === entry.name + "，" + entry.difficulty, entry.id + " 的列表或读屏名称不正确");
      stamp.click();
      const detail = root.querySelector<HTMLElement>(".achievement-detail");
      check(detail && !detail.querySelector("button, a"), "徽章详情应只展示条件、线索和进度");
      const heading = detail?.querySelector("h4");
      check(heading?.textContent === entry.name && detail?.getAttribute("aria-labelledby") === heading.id,
        entry.id + " 的详情未用徽章名作为标题和读屏名称");
      check(detail?.querySelector("p")?.textContent === (entry.hint ?? entry.description), entry.id + " 的获取提示不正确");
      check(!!detail?.querySelector("[data-stamp-veiled]") === !!entry.hint, entry.id + " 的未收集印章状态不正确");
    }
    check(world.scene === "room" && position.x === world.player.x && position.y === world.player.y,
      "翻阅徽章移动了玩家");
  }
  button('[data-book-chapter="explore"]').click();
  button('[data-book-pick="camp"]').click();
  const detail = root.querySelector<HTMLElement>(".achievement-detail")!;
  check(document.activeElement === detail, "选择徽章后焦点没有进入线索");
  check(!/派大星|30 秒/.test(detail.textContent ?? ""), "未到访就揭开了营火彩蛋");
  check(!detail.querySelector("[data-book-go]"), "隐藏章提供了直达入口");
  button('[data-book-pick="camp"]').click();
  check(document.activeElement === button('[data-book-pick="camp"]'), "收起线索后，焦点没有回到同一枚章");
  button('[data-book-chapter="daily"]').click();
  button('[data-book-pick="gifts"]').click();
  check(root.scrollWidth <= root.clientWidth + 1, "徽章册内出现横向溢出");
  button(".achievement-back").click();
  check(!root.isConnected && document.activeElement === button("[data-achievement-book]"), "返回纪念物未回到册子封面");
  button(".bag-close").click();
  check(!world.suspended, "背包收起后地图仍暂停");
  world.visit("gifts");
  check(!earned().includes("gifts"), "查看徽章已发放礼物");
  const choice = (text: string) => [...document.querySelectorAll<HTMLButtonElement>(".activity-actions button")]
    .find(b => b.textContent?.includes(text));
  for (const text of ["解开左边", "解开右边", "掀开盒盖", "收下这份心意"]) {
    await wait(() => !!choice(text), "未能打开礼物：" + text);
    choice(text)!.click();
  }
  check(earned().join(",") === "gifts", "实际收礼后没有恰好一枚新章");
  const notice = document.querySelector<HTMLElement>(".achievement-flash")!;
  check(!notice.hidden && notice.textContent?.includes("成就已解锁"), "新成就缺少页面提示");
  const corner = notice.getBoundingClientRect();
  const rect = world.canvas.getBoundingClientRect();
  check(corner.top >= rect.top && corner.bottom <= rect.bottom &&
    corner.top < rect.top + rect.height / 2 && corner.left >= rect.left &&
    corner.right <= rect.right && rect.right - corner.right <= 20, "成就提示没有定位在游戏画面右上角");
  check(Math.abs(rect.width - frame.width) < 1 && Math.abs(rect.width / rect.height - 1.5) < .01, "翻册改变游戏画幅");
  check(document.documentElement.scrollWidth <= innerWidth + 1, "徽章册把页面撑宽");
  log(`新档 0/${achievementDefinitions.length}，五章齐全，逐枚翻阅仍在原地，亲手拆礼物后获得第一枚徽章。`);

  await wait(() => notice.hidden, "第一枚徽章的提示未收起");
  const originalStart = OscillatorNode.prototype.start;
  let sounds = 0;
  OscillatorNode.prototype.start = function (...args) {
    // Count the opening D5 of each synthesized badge chime.
    if (this.type === "triangle" && Math.abs(this.frequency.value - 587.33) < .1) sounds++;
    return originalStart.apply(this, args);
  };
  const audioButtons = [button(".effects-toggle"), button(".sound-toggle"), button(".music-toggle")];
  const originalSettings = audioButtons.map(control => control.getAttribute("aria-pressed") === "true");
  function set(control: HTMLButtonElement, on: boolean) {
    if ((control.getAttribute("aria-pressed") === "true") !== on) control.click();
  }
  const [effects, master, music] = audioButtons;
  function showing(id: string) {
    return !notice.hidden && notice.querySelector("strong")?.textContent === achievementDefinitions.find(entry => entry.id === id)?.name;
  }
  try {
    set(master, true); set(music, false); set(effects, false);
    world.onAchievementEvent("fox-content");
    world.onAchievementEvent("fox-reconciled");
    await wait(() => showing("fox"), "第一枚狐狸徽章被第二枚抢占");
    await wait(() => showing("fox-peace"), "连续解锁漏掉了第二枚");
    check(sounds === 0, "关闭互动音效仍播放成就音");
    set(effects, true);
    world.onAchievementEvent("wreath-worn");
    await wait(() => showing("wreath") && sounds === 1, "关闭背景音乐后，成就音未独立播放");
    set(master, false);
    for (const egg of ["dew", "sunset", "firefly"] as const) world.onAchievementEvent(egg);
    await wait(() => showing("day-secrets"), "总静音时没有显示成就");
    await wait(() => notice.hidden, "末条提示未收起");
    check(sounds === 1, "总静音时仍播放成就音");
    world.onAchievementEvent("fox-content");
    check(notice.hidden && sounds === 1, "重复完成已解锁成就时再次弹出或发声");
    log("连续成就逐枚提示，合成提示音受互动音效和总静音控制，背景音乐可独立关闭。");
  } finally {
    OscillatorNode.prototype.start = originalStart;
    audioButtons.forEach((control, index) => set(control, originalSettings[index]));
  }

  button(".bag-toggle").click();
  button('.bag-tabs [data-tab="keepsakes"]').click();
  button("[data-achievement-book]").click();
  button('[data-book-chapter="daily"]').click();
  const fox = achievementDefinitions.find(entry => entry.id === "fox-peace")!;
  const stamp = button('[data-book-pick="fox-peace"]');
  check(stamp.textContent?.trim() === fox.name && stamp.getAttribute("aria-label") === fox.name + "，已盖章",
    "和好后列表或读屏名称不正确");
  stamp.click();
  const foxDetail = document.querySelector(".achievement-detail");
  check(foxDetail?.querySelector("h4")?.textContent === fox.name && foxDetail.querySelector("p")?.textContent === fox.description &&
    !foxDetail.querySelector("[data-stamp-veiled]"), "和好后未展开完整的徽章详情和印章");
  button(".achievement-back").click();
  button(".bag-close").click();

  await world.prepareScene("garden");
  world.switchScene("garden");
  for (const [index, id] of ["prism-rose", "prism-calendula"].entries()) {
    const flower = world.config.spots.find(spot => spot.id === id)!;
    world.switchScene("garden", flower.approach);
    world.interact();
    await wait(() => readProgress(localStorage.getItem(SAVE_KEY)).rainbowFlowers.includes(id), "采花未记入花谱");
    if (index === 0) {
      await wait(() => !notice.hidden && notice.dataset.reward === "keepsake", "首次领取花谱缺少纪念物提示");
      check(notice.querySelector("strong")?.textContent === "七色花谱" && !!notice.querySelector(".bag-flower-cover"),
        "纪念物提示缺少七色花谱的名称或封面");
      await wait(() => notice.hidden, "纪念物提示未收起");
    } else {
      check(notice.hidden, "增加第二枚花标本时重复发放了花谱");
    }
  }
  log("首次采花时收到七色花谱提示，采下第二朵花后只更新已有花谱。");
}
