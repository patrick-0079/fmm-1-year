import type { Point } from "./core";
import { actionOption } from "./dialogue-options";
import type { World } from "./world";
import type { Hotspot } from "./maps";
import { sfx } from "./sound";
import { drawLightHalo } from "./lights";
import { reservedShortcut, readingTarget } from "./input";
import cakeUrl from "./assets/anniversary-cake.webp";
import { sceneImage } from "./texture-cache";
import { sceneArt } from "./scene-art";
import { wishAtBurst, wishOpacity } from "./celebration";
import {
  cakeGuides,
  cakePlates,
  followsCakeGuide,
  drawCakeSlice,
} from "./cake-party";
import { drawPartyProp } from "./party-art";
import type { ItemId } from "./items";
import { GiftUnwrapping, drawUnwrappingGift } from "./gift-unwrapping";
import "./gift-unwrapping.css";
import { mountQianxiaoDuel } from "./qianxiao-duel-ui";

interface Hooks {
  complete: (id: string) => void;
  toast: (text: string) => void;
  reward?: (id: ItemId) => void;
  isComplete?: (id: string) => boolean;
}
interface Particle extends Point {
  vx: number;
  vy: number;
  life: number;
  color: string;
  maxLife: number;
  sparkle: number;
}
interface WorkbenchHandle {
  cancelInput: () => void;
  dispose: () => void;
  tick?: (dt: number) => void;
}
const colors = ["#f49fbc", "#9ddbe9", "#c1a4ea", "#ffdb80", "#b4e9bc"];
const narrowDialogue = matchMedia("(max-width: 540px)");
const balloonTies = [{x:179,y:260,frame:0}, {x:205,y:261,frame:2}, {x:231,y:260,frame:3}];
const flightEnd = 340;

function balloonBox(i: number, amount: number, rise = 0) {
  const tie = balloonTies[i], full = amount / 4;
  const h = 31 + full * 31, w = h * .58;
  const ribbonEnd = tie.y + (228 - i * 7 - tie.y) * full;
  return { x: tie.x - w / 2, y: ribbonEnd - h - rise, w, h };
}

export class Activities {
  private cakeImage = sceneImage(cakeUrl);
  private mode = "";
  private dialogueEnd?: () => void;
  private dialogueAt?: { scene: World["scene"]; point: Point };
  private activityLocation?: { scene: World["scene"]; spot: Hotspot };
  private workbenchHandle?: WorkbenchHandle;
  private duelHandle?: ReturnType<typeof mountQianxiaoDuel>;
  private duelExplained = false;
  private hud: HTMLElement;
  private status: HTMLElement;
  private controls: HTMLElement;
  private speaker: HTMLElement;
  private portrait: HTMLCanvasElement;
  private cakeStage = 0;
  private blow = 0;
  private blowing = false;
  private cutStart: Point | null = null;
  private cutEnd: Point | null = null;
  private cutStroke: Point[] = [];
  private cakeCuts = 0;
  private eaten = new Set<number>();
  private eatTime = 0;
  private eating = 0;
  private gift = new GiftUnwrapping();
  private giftCollected = false;
  private giftReturnFocus = false;
  private balloon = [0, 0, 0];
  // null while the ribbons are tied to the stall; flightEnd leaves the hooks empty.
  private balloonRise: number | null;
  private bursts = 0;
  private sessionLaunches = 0;
  private launches = 0;
  private particles: Particle[] = [];
  private rockets: (Point & {
    target: Point;
    color: string;
    pattern: number;
    trail: Point[];
  })[] = [];
  private skyWishes: (Point & {
    text: string;
    life: number;
    maxLife: number;
  })[] = [];
  constructor(
    private world: World,
    private hooks: Hooks,
  ) {
    this.balloonRise = hooks.isComplete?.("balloons") ? flightEnd : null;
    this.hud = document.querySelector(".activity-hud")!;
    this.status = this.hud.querySelector(".activity-status")!;
    new ResizeObserver(() => this.updateReadingFocus()).observe(this.status);
    this.status.addEventListener("scroll", () => this.updateReadingFocus(), { passive: true });
    this.status.addEventListener("keydown", event => {
      if (this.status.tabIndex === 0 && ["ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(event.key))
        event.stopPropagation(); // Scroll the focused letter-sized text area with the browser's native keys.
    });
    this.controls = this.hud.querySelector(".activity-actions")!;
    this.speaker = document.createElement("strong");
    this.speaker.className = "dialogue-name";
    this.speaker.hidden = true;
    this.status.before(this.speaker);
    this.portrait = document.createElement("canvas");
    this.portrait.className = "dialogue-portrait";
    this.portrait.width = 48;
    this.portrait.height = 56;
    this.portrait.setAttribute("aria-hidden", "true");
    this.portrait.hidden = true;
    this.hud.prepend(this.portrait);
    this.hud
      .querySelector(".activity-close")!
      .addEventListener("click", () => this.close());
    world.onDraw = (c, t) => this.draw(c, t);
    world.onEffects = (c) => this.drawEffects(c);
    world.onTick = (dt, t) => {
      this.tick(dt, t);
      this.workbenchHandle?.tick?.(dt);
    };
    world.onPointer = (type, p) => this.pointer(type, p);
    const cancel = world.onInputCancel;
    world.onInputCancel = () => {
      cancel();
      this.blowing = false;
      this.cutStart = null;
      this.cutStroke = [];
      this.gift.cancelPointer();
      this.workbenchHandle?.cancelInput();
    };
    const previousAction = world.onAction;
    world.onAction = (pressed) => {
      if (!this.active || this.dismissIfOutOfReach()) return previousAction(pressed);
      if (world.suspended) return true;
      if (this.mode === "workbench" || this.gardenWorkshopOpen || this.mode === "qianxiao-duel") return true;
      if (this.mode === "cake" && this.cakeStage === 0) {
        this.blowing = pressed;
        if (pressed) sfx("blow");
        return true;
      }
      if (!pressed) return true;
      if (this.mode === "fireworks") {
        this.launch();
        return true;
      }
      if (this.mode === "gifts" && this.gift.busy) return true;
      const focused = document.activeElement;
      const action =
        focused instanceof HTMLButtonElement &&
        this.hud.contains(focused) &&
        !focused.disabled
          ? focused
          : this.controls.querySelector<HTMLButtonElement>(
              "button:not(:disabled)",
            );
      if (action) action.click();
      else this.close();
      return true;
    };
    window.addEventListener("keydown", (e) => {
      if (reservedShortcut(e) || world.suspended || readingTarget(e.target)) return;
      if (e.key === "Escape" && this.active) this.close();
      if (this.mode === "gifts" && this.gift.stage === "tied" && ["1", "2"].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) this.untieGift(Number(e.key) - 1);
      }
    });
    window.addEventListener("blur", () => {
      this.blowing = false;
      this.cutStart = null;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.blowing = false;
    });
  }
  get dialogueOpen() { return this.dialogueAt !== undefined; }
  get active() {
    return !!this.mode;
  }
  finishEquipmentChoice() {
    // These lightweight conversations intercept E/right click even though the
    // character can walk. Finish the choice so the next input is a map action.
    if (!this.world.restState && ["dialogue", "nature", "note"].includes(this.mode)) this.close();
  }
  private hidePanel() {
    const returnFocus = this.hud.contains(document.activeElement);
    this.workbenchHandle?.dispose();
    this.workbenchHandle = undefined;
    this.duelHandle?.dispose();
    this.duelHandle = undefined;
    this.dialogueEnd?.();
    this.dialogueEnd = undefined;
    this.dialogueAt = undefined;
    this.activityLocation = undefined;
    delete this.hud.dataset.dock;
    this.status.removeAttribute("tabindex");
    this.speaker.removeAttribute("data-read-more");
    this.mode = "";
    this.hud.hidden = true;
    this.controls.replaceChildren();
    if (returnFocus && !this.world.suspended) this.world.canvas.focus({preventScroll:true});
  }
  private dismissIfOutOfReach() {
    const at = this.dialogueAt;
    const location = this.activityLocation;
    if (location) {
      if (location.scene === this.world.scene && this.world.inInteractionRange(location.spot)) return false;
    } else if (!at || (at.scene===this.world.scene &&
      Math.hypot(this.world.player.x-at.point.x, this.world.player.y-at.point.y)<=72)) return false;
    // Walking away must not clear a held key, touch direction or click-to-walk route.
    this.hidePanel();
    return true;
  }
  dismissDialogue(at: Point) {
    if (this.dialogueAt?.point === at) this.hidePanel();
  }
  private positionDialogue() {
    if (!this.dialogueAt || !narrowDialogue.matches) return;
    // Work in the 600 × 400 logical viewport, independently of phone size or DPR.
    const speaker = this.world.project(this.dialogueAt.point).y;
    const player = this.world.project(this.world.player).y;
    const above = Math.min(speaker, player) - 50;
    const below = 400 - Math.max(speaker, player) - 7;
    // Keep the panel on its side near the centre while the camera follows a few steps.
    const last = this.hud.dataset.dock;
    const top = above > below + (last === "bottom" ? 20 : last === "top" ? -20 : 0);
    const dock = top ? "top" : "bottom";
    if (last !== dock) this.hud.dataset.dock = dock;
    const height = Math.min(52, Math.floor((top ? above : below) / 4)) + "%";
    if (this.hud.style.getPropertyValue("--dialogue-room") !== height)
      this.hud.style.setProperty("--dialogue-room", height);
  }
  private updateReadingFocus() {
    const scrollable = !!this.dialogueAt && this.status.clientHeight > 0 &&
      this.status.scrollHeight > this.status.clientHeight + 1;
    if (scrollable && narrowDialogue.matches)
      this.status.tabIndex = 0;
    else this.status.removeAttribute("tabindex");
    this.speaker.toggleAttribute("data-read-more", scrollable &&
      this.status.scrollHeight - this.status.clientHeight - this.status.scrollTop > 4);
  }
  close() {
    this.hidePanel();
    this.world.actorHidden = false;
    if (this.cakeStage === 4) this.cakeStage = 2;
    this.blowing = false;
    this.cutStart = null;
    this.cutStroke = [];
    this.gift.cancelPointer();
    this.giftReturnFocus = false;
    if (!this.world.restState) this.world.setFocus(null);
    this.world.paused = false;
    this.world.clearInput();
  }
  reset() {
    this.close();
    this.cakeStage = 0;
    this.cakeCuts = 0;
    this.eaten.clear();
    this.eatTime = 0;
    this.blow = 0;
    this.balloon = [0, 0, 0];
    this.balloonRise = null;
    this.bursts = 0;
    this.launches = 0;
    this.particles = [];
    this.rockets = [];
    this.skyWishes = [];
    this.giftCollected = false;
    this.gift.reset();
  }
  private begin(mode: string, text: string, point?: Point, zoom = 1) {
    this.close();
    this.mode = mode;
    this.hud.dataset.mode = mode;
    this.hud.hidden = false;
    this.speaker.hidden = true;
    this.portrait.hidden = true;
    this.status.textContent = text;
    if (point) {
      this.world.setFocus(point, zoom);
      this.world.paused = true;
    }
  }
  private action(text: string, run: () => void, className = "") {
    const button = document.createElement("button");
    button.className = `map-action ${className}`;
    button.textContent = text;
    button.addEventListener("click", () => {
      if (button.parentElement === this.controls && !this.dismissIfOutOfReach()) run();
    });
    this.controls.append(button);
    return button;
  }
  cake() {
    if (this.cakeStage === 3) {
      this.cakeStage = 0;
      this.blow = 0;
      this.cakeCuts = 0;
      this.eaten.clear();
    }
    this.begin(
      "cake",
      "第一块蛋糕，给芙芙 · 在桌上许个愿吧",
      { x: 309, y: 236 },
      2.8,
    );
    this.cakeControls();
  }
  private cakeControls() {
    this.controls.replaceChildren();
    if (this.cakeStage === 0) {
      const button = this.action("按住吹蜡烛", () => {});
      button.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        this.blowing = true;
        sfx("blow");
      });
      for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
        button.addEventListener(event, () => (this.blowing = false));
      button.addEventListener("keydown", (e) => {
        if (reservedShortcut(e)) return;
        if ([" ", "Enter"].includes(e.key)) {
          e.preventDefault();
          this.blowing = true;
        }
      });
      button.addEventListener("keyup", () => (this.blowing = false));
      button.addEventListener("blur", () => (this.blowing = false));
    } else if (this.cakeStage === 1) {
      this.status.textContent = `沿第 ${this.cakeCuts + 1} 条虚线滑动切开 · 三刀分成六块（${this.cakeCuts}/3）`;
      this.action(`沿第 ${this.cakeCuts + 1} 条线切开 · E`, () =>
        this.cutCake(),
      );
    } else if (this.cakeStage === 2) {
      this.status.textContent = `六份甜甜已经装盘 · 剩 ${6 - this.eaten.size} 块，点盘子选一块给芙芙尝尝`;
      this.action("和芙芙一起吃一块 🍰", () => this.eatSlice());
    } else if (this.cakeStage === 4) {
      this.status.textContent = "芙芙正在尝一口周年蛋糕…";
      this.action("跳过吃蛋糕动画", () => this.finishEating());
    }
  }
  private cutCake() {
    this.cakeCuts++;
    this.cakeStage = this.cakeCuts >= 3 ? 2 : 1;
    this.cutStart = null;
    this.cutEnd = null;
    this.cutStroke = [];
    sfx("slice");
    this.cakeControls();
  }
  private eatSlice(index?: number) {
    const next =
      index ??
      Array.from({ length: 6 }, (_, i) => i).find((i) => !this.eaten.has(i));
    if (next === undefined || this.eaten.has(next) || this.cakeStage !== 2)
      return;
    this.eating = next;
    this.eatTime = 0;
    this.cakeStage = 4;
    this.world.actorHidden = true;
    this.cakeControls();
  }
  private finishEating() {
    if (this.cakeStage !== 4) return;
    this.eaten.add(this.eating);
    this.world.actorHidden = false;
    this.cakeStage = this.eaten.size === 6 ? 3 : 2;
    this.hooks.complete("cake");
    this.hooks.reward?.("berryBag");
    sfx("complete");
    this.cakeControls();
    if (this.cakeStage === 3) {
      this.status.textContent = "六块蛋糕都甜甜地分享完啦 · 芙芙，一周年快乐 ♡";
      this.controls.replaceChildren();
      this.action("再准备一份周年蛋糕", () => this.cake());
    }
  }
  gifts() {
    this.begin(
      "gifts",
      "给芙芙的一份心意 · 先轻轻解开两边的缎带",
      { x: 454, y: narrowDialogue.matches ? 310 : 293 },
      2.4,
    );
    this.world.actorHidden = true;
    this.gift.reset(this.giftCollected || !!this.hooks.isComplete?.("gifts"));
    this.giftControls();
  }
  private giftControls() {
    const keepFocus = this.controls.contains(document.activeElement) || this.giftReturnFocus;
    this.controls.replaceChildren();
    const gift = this.gift;
    if (gift.stage === "tied") {
      this.status.textContent = gift.ribbons.some(Boolean)
        ? "一边已经松开啦 · 再解开另一端"
        : "给芙芙的一份心意 · 点缎带两端，或向两边轻轻拉开";
      ["解开左边缎带", "解开右边缎带"].forEach((label, i) => {
        if (!gift.ribbons[i]) {
          const button = this.action(`${label} · ${i + 1}`, () => this.untieGift(i));
          button.setAttribute("aria-keyshortcuts", String(i + 1));
        }
      });
    } else if (gift.stage === "untying") {
      this.status.textContent = "缎带慢慢松开…";
    } else if (gift.stage === "ready") {
      this.status.textContent = "缎带已经解开 · 盒子里会藏着什么呢？";
      this.action("轻轻掀开盒盖 · E", () => {
        if (gift.open()) { sfx("flip"); this.giftControls(); }
      });
    } else if (gift.stage === "opening") {
      this.status.textContent = "把柔软的纸衬拨开，看看这份心意…";
    } else if (gift.stage === "revealed") {
      this.status.textContent = "是草莓缎带鞋！愿每一步，都有温柔相伴。";
      this.action(gift.previouslyCollected ? "收好这份心意 · E" : "收下这份心意 · E", () => {
        if (gift.collect()) {
          this.giftCollected = true;
          this.hooks.complete("gifts");
          this.hooks.reward?.("ribbonShoes");
          sfx("complete");
        }
        this.giftControls();
      });
    } else {
      this.status.textContent = "草莓缎带鞋已收在背包里 · 喜欢的时候，就穿着它出发吧。";
      this.action("带着心意继续散步 · E", () => this.close());
      this.action("再拆一次", () => { gift.reset(true); this.giftControls(); });
    }
    if (keepFocus) {
      const next = this.controls.querySelector<HTMLButtonElement>("button");
      this.giftReturnFocus = !next;
      (next ?? this.world.canvas).focus({preventScroll:true});
    }
  }
  private untieGift(index: number) {
    if (this.gift.untie(index)) { sfx("flip"); this.giftControls(); }
  }
  balloons(spot: Hotspot) {
    if (this.balloonRise !== null) {
      this.balloon = [0, 0, 0];
      this.balloonRise = null;
    }
    this.begin("balloons", "点摊位上的气球充气 · 每只四下，再一起放飞");
    this.activityLocation = { scene: this.world.scene, spot };
    this.balloonControls();
  }
  private balloonControls() {
    this.controls.replaceChildren();
    this.balloon.forEach((amount, i) => {
      const b = this.action(`${["粉", "蓝", "紫"][i]}气球 ${amount}/4`, () =>
        this.inflate(i),
      );
      b.disabled = amount === 4 || this.balloonRise !== null;
    });
    if (this.balloon.every((n) => n === 4) && this.balloonRise === null)
      this.action("一起放飞", () => {
        this.balloonRise = 0;
        sfx("release");
        this.hooks.complete("balloons");
        this.status.textContent = "愿芙芙的每个小心愿，都能轻轻飞到星星旁";
        this.controls.replaceChildren();
      });
  }
  private inflate(i: number) {
    if (this.balloon[i] < 4 && this.balloonRise === null) {
      this.balloon[i]++;
      sfx("inflate");
      this.balloonControls();
    }
  }
  fireworks(spot: Hotspot) {
    if (this.mode === "fireworks") {
      this.launch();
      return;
    }
    this.sessionLaunches = 0;
    this.begin("fireworks", "在花园里点亮烟花 · 点击上方天空，或按 E 连续发射");
    this.activityLocation = { scene: this.world.scene, spot };
    this.action("点燃一朵烟花", () => this.launch());
    this.action("♡ 爱心烟花", () => this.launch(undefined, 0));
    this.action("✦ 星星烟花", () => this.launch(undefined, 1));
    this.action("✧ 金色花火", () => this.launch(undefined, 2));
    this.launch();
  }
  private launch(point?: Point, pattern?: number) {
    if (this.rockets.length > 3) return;
    const origin = { x: 680, y: 450 };
    this.rockets.push({
      ...origin,
      target: point ?? {
        x: 520 + Math.random() * 230,
        y: 290 + Math.random() * 70,
      },
      color: colors[this.launches % colors.length],
      pattern: pattern ?? this.launches % 3,
      trail: [],
    });
    this.launches++;
    this.sessionLaunches++;
    this.status.textContent = `本次已放出 ${this.sessionLaunches} 朵烟花`;
    if (this.sessionLaunches === 3) this.hooks.complete("fireworks");
    sfx("launch");
  }
  note(text: string, link?: string) {
    this.begin("note", text);
    if (link) {
      const anchor = document.createElement("a");
      anchor.className = "map-action";
      anchor.href = link;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = "去 B 站见芙芙 ↗";
      this.controls.append(anchor);
    }
  }
  menu(text: string, options: { title: string; run: () => void }[], point?: Point, zoom = 1) {
    this.begin("nature", text, point, zoom);
    for (const option of options) this.action(actionOption(option.title), option.run);
  }
  localMenu(spot: Hotspot, text: string, options: { title: string; run: () => void }[]) {
    this.menu(text, options);
    this.activityLocation = { scene: this.world.scene, spot };
  }
  get gardenWorkshopOpen() { return this.mode === "garden-workshop"; }
  openQianxiaoDuel() {
    this.begin("qianxiao-duel", "");
    this.world.paused = true;
    this.duelHandle = mountQianxiaoDuel(this.controls, this.status, {
      guide: !this.duelExplained,
      started: () => { this.duelExplained = true; },
      win: () => this.world.onAchievementEvent("qianxiao-duel-win"),
      close: () => this.close(),
      suspended: () => this.world.suspended,
    });
  }
  workbench(title: string, mount: (root: HTMLElement, status: HTMLElement) => WorkbenchHandle,
    mode: "workbench" | "garden-workshop" = "workbench") {
    this.begin(mode, "");
    this.world.paused = true;
    this.speaker.textContent = title;
    this.speaker.hidden = false;
    this.status.id = mode === "garden-workshop" ? "garden-workshop-instruction" : "town-workbench-instruction";
    this.workbenchHandle = mount(this.controls, this.status);
  }
  dialogue(
    speaker: string,
    text: string,
    options: { title: string; run: () => void }[],
    paint: ((c: CanvasRenderingContext2D) => void) | { draw: (c: CanvasRenderingContext2D) => void; ready: Promise<boolean> } | null,
    at: Point,
    onClose?: () => void,
    hint?: string,
    content?: HTMLElement,
  ) {
    const keepFocus = this.hud.contains(document.activeElement);
    if (this.dialogueAt?.point === at && this.dialogueAt.scene === this.world.scene) {
      // Timed lines can change while the player is walking away. Replace the
      // page without cancelling their held direction or click-to-walk route.
      this.dialogueEnd?.();
      this.controls.replaceChildren();
      this.status.textContent = text;
    } else this.begin("dialogue", text);
    if (hint) {
      const note = document.createElement("span");
      note.className = "dialogue-hint";
      note.textContent = hint;
      this.status.append(note);
    }
    const encounter = this.dialogueAt = {scene:this.world.scene, point:at};
    this.positionDialogue();
    this.dialogueEnd = onClose;
    this.speaker.textContent = speaker;
    this.speaker.hidden = false;
    this.portrait.hidden = !paint;
    if (paint) {
      const c = this.portrait.getContext("2d")!;
      c.clearRect(0, 0, 48, 56);
      c.imageSmoothingEnabled = false;
      if (typeof paint === "function") paint(c);
      else void paint.ready.then(ok => { if (ok && this.dialogueAt === encounter) paint.draw(c); });
    }
    for (const option of options) this.action(option.title, () => {
      if (this.dialogueAt === encounter) option.run();
    });
    if (content) this.controls.append(content);
    this.hud.scrollTop = 0;
    this.status.scrollTop = 0;
    this.updateReadingFocus();
    if (keepFocus) (this.controls.querySelector<HTMLButtonElement>("button") ??
      this.hud.querySelector<HTMLButtonElement>(".activity-close"))?.focus({preventScroll:true});
  }
  private pointer(type: string, point: Point) {
    if (this.dismissIfOutOfReach()) return false;
    if (this.mode === "cake") {
      if (type === "down" && this.cakeStage === 1) {
        this.cutStart = point;
        this.cutEnd = point;
        this.cutStroke = [point];
      }
      if (type === "move" && this.cutStart) {
        this.cutEnd = point;
        this.cutStroke.push(point);
      }
      if (type === "up" && this.cutStart) {
        this.cutStroke.push(point);
        if (followsCakeGuide(this.cutStroke, this.cakeCuts)) this.cutCake();
        else {
          this.cutStart = null;
          this.cutEnd = null;
          this.status.textContent =
            "沿亮起的虚线，从一端滑到另一端试试（也可以按 E 辅助切开）";
        }
      }
      if (type === "down" && this.cakeStage === 2) {
        const index = cakePlates.findIndex(
          (p) => Math.hypot(p.x - point.x, p.y - point.y) < 9,
        );
        if (index >= 0) this.eatSlice(index);
      }
      if (type === "cancel") {
        this.cutStart = null;
        this.cutEnd = null;
      }
      return true;
    }
    if (this.mode === "gifts") {
      if (this.gift.pointer(type, point)) {
        sfx("flip");
        this.giftControls();
      }
      return true;
    }
    if (this.mode === "balloons" && type === "down" && this.balloonRise === null) {
      const i = balloonTies.reduce((nearest, tie, index) =>
        Math.abs(point.x - tie.x) < Math.abs(point.x - balloonTies[nearest].x) ? index : nearest, 0);
      const box = balloonBox(i, this.balloon[i]);
      // Include its tether so repeated taps still reach the same rising balloon.
      if (point.x >= box.x - 2 && point.x <= box.x + box.w + 2 &&
          point.y >= box.y - 2 && point.y <= balloonTies[i].y + 2) {
        this.inflate(i);
        return true;
      }
    }
    if (this.mode === "fireworks" && type === "down" && point.y < 390) {
      this.launch(point);
      return true;
    }
    return false;
  }
  private tick(dt: number, _time: number) {
    this.dismissIfOutOfReach();
    this.positionDialogue();
    if (this.mode === "gifts" && this.gift.tick(dt, matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      if (this.gift.stage === "revealed") sfx("match");
      this.giftControls();
    }
    if (this.mode === "cake" && this.cakeStage === 4) {
      this.eatTime += dt;
      if (this.eatTime >= 3) this.finishEating();
    }
    if (this.blowing && this.cakeStage === 0) {
      this.blow = Math.min(1, this.blow + dt / 1.65);
      this.status.textContent = `轻轻吹一口气… ${Math.round(this.blow * 100)}%`;
      if (this.blow === 1) {
        this.cakeStage = 1;
        this.blowing = false;
        sfx("match");
        this.cakeControls();
      }
    }
    if (this.balloonRise !== null && this.balloonRise < flightEnd)
      this.balloonRise = this.world.scene === "garden" ? Math.min(flightEnd, this.balloonRise + dt * 42) : flightEnd;
    for (const wish of this.skyWishes) {
      wish.life -= dt;
      wish.y -= dt * 4;
    }
    this.skyWishes = this.skyWishes.filter((w) => w.life > 0);
    for (const rocket of [...this.rockets]) {
      const dx = rocket.target.x - rocket.x,
        dy = rocket.target.y - rocket.y,
        distance = Math.hypot(dx, dy);
      if (distance < dt * 230 + 1) {
        this.rockets.splice(this.rockets.indexOf(rocket), 1);
        this.bursts++;
        const text = wishAtBurst(this.bursts - 1);
        this.skyWishes.push({
          text,
          x: rocket.x,
          y: rocket.y,
          life: 3.4,
          maxLife: 3.4,
        });
        this.skyWishes = this.skyWishes.slice(-4);
        sfx("burst");
        for (let i = 0; i < 144; i++) {
          const angle = (i / 144) * Math.PI * 2;
          const radius =
            rocket.pattern === 1
              ? (Math.cos(angle * 5) * 0.27 + 0.73) * 100
              : 65 + Math.random() * 42;
          const ring = i % 3 === 0 ? 0.65 : 1;
          let vx = Math.cos(angle) * radius * ring,
            vy = Math.sin(angle) * radius * ring;
          if (rocket.pattern === 0) {
            vx = 16 * Math.sin(angle) ** 3 * 5.5 * ring;
            vy =
              -(
                13 * Math.cos(angle) -
                5 * Math.cos(2 * angle) -
                2 * Math.cos(3 * angle) -
                Math.cos(4 * angle)
              ) *
              5.5 *
              ring;
          }
          const life = 2.2 + Math.random() * 0.65;
          this.particles.push({
            x: rocket.x,
            y: rocket.y,
            vx,
            vy,
            life,
            maxLife: life,
            color:
              rocket.pattern === 0
                ? ["#ff478d", "#ffad45", "#d566ff"][i % 3]
                : rocket.pattern === 1
                  ? ["#9e64ff", "#ffc642", "#43d8ee"][i % 3]
                  : ["#ffb63d", "#ff698d", "#43c9b6"][i % 3],
            sparkle: i % 12,
          });
        }
      } else {
        rocket.trail.push({ x: rocket.x, y: rocket.y });
        if (rocket.trail.length > 13) rocket.trail.shift();
        rocket.x += (dx / distance) * dt * 230;
        rocket.y += (dy / distance) * dt * 230;
      }
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += dt * 15;
      p.vx *= Math.max(0, 1 - dt * 0.22);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  private draw(c: CanvasRenderingContext2D, t: number) {
    c.save();
    if (this.world.scene === "room") {
      if (this.mode === "gifts") {
        drawUnwrappingGift(c, this.gift, t, matchMedia("(prefers-reduced-motion: reduce)").matches);
        this.world.drawAvatarAt(c, 503, 318, 1);
      }
    }
    if (this.world.scene === "garden" && this.balloonRise !== null && this.balloonRise < flightEnd)
      this.drawBalloons(c, t, this.balloonRise);
    c.restore();
  }
  drawTiedBalloons(c: CanvasRenderingContext2D) {
    if (this.balloonRise === null) this.drawBalloons(c, this.world.ambientTime, 0);
  }
  private drawBalloons(c: CanvasRenderingContext2D, time: number, rise: number) {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.balloon.forEach((amount, i) => {
      const {x, y, w, h} = balloonBox(i, amount, rise);
      c.save();
      c.translate(x + w / 2, y + h);
      if (this.balloonRise === null && amount > 0) {
        const length = balloonTies[i].y - (y + h);
        c.strokeStyle = "#9a7661";
        c.lineWidth = .65;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(-1.8, length * .6, 0, length);
        c.stroke();
      }
      if (!still) c.rotate(Math.sin(time * 1.1 + i) * .028);
      drawPartyProp(c, balloonTies[i].frame, -w / 2, -h, w, h);
      c.restore();
    });
  }
  private drawEffects(c: CanvasRenderingContext2D) {
    if (this.world.scene !== "garden") return;
    c.save();
    c.globalCompositeOperation = "source-over";
    for (const rocket of this.rockets) {
      rocket.trail.forEach((p, i) => {
        c.globalAlpha = ((i + 1) / rocket.trail.length) * 0.65;
        c.fillStyle = i % 2 ? "#ffd78a" : "#fff5cb";
        c.fillRect(p.x - 1, p.y - 1, 2, 3);
      });
      c.globalAlpha = 1;
      c.strokeStyle = "#ffd887";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(rocket.x, rocket.y + 16);
      c.lineTo(rocket.x, rocket.y);
      c.stroke();
      c.fillStyle = "#fff7dd";
      c.fillRect(rocket.x - 2, rocket.y - 2, 4, 4);
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const p of this.particles) {
      const age = p.maxLife - p.life;
      c.globalAlpha = Math.max(0, Math.min(reduced ? 0.55 : 1, p.life / 0.9));
      if (p.sparkle === 0 && !reduced) {
        const glow = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 7);
        glow.addColorStop(0, p.color + "99");
        glow.addColorStop(1, p.color + "00");
        c.fillStyle = glow;
        c.fillRect(p.x - 7, p.y - 7, 14, 14);
      }
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x), Math.round(p.y), 2.5, 2.5);
      c.strokeStyle = p.color;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.x - p.vx * 0.055, p.y - p.vy * 0.055);
      c.stroke();
      if (p.sparkle < 2 && age > 0.35) {
        c.fillStyle = "#fff7dc";
        c.fillRect(p.x - 3, p.y, 7, 1);
        c.fillRect(p.x, p.y - 3, 1, 7);
      }
    }

    const area = this.world.visibleArea;
    c.font = 'bold 13px "Microsoft YaHei","PingFang SC",sans-serif';
    c.textAlign = "center";
    for (const wish of this.skyWishes) {
      c.globalAlpha = wishOpacity(wish.life, wish.maxLife);
      const margin = c.measureText(wish.text).width / 2 + 12;
      const x = Math.max(
        area.x + margin,
        Math.min(area.x + area.w - margin, wish.x),
      );
      const y = Math.max(area.y + 58, wish.y - 9);
      c.lineWidth = 3;
      c.lineJoin = "round";
      c.strokeStyle = "#77516d";
      c.strokeText(wish.text, x, y);
      c.fillStyle = "#fff2bd";
      c.fillText(wish.text, x, y);
      c.fillStyle = "#ffd4e4";
      c.fillRect(x - margin + 3, y - 8, 2, 2);
      c.fillRect(x + margin - 5, y - 4, 2, 2);
    }
    c.restore();
  }
  drawCake(c: CanvasRenderingContext2D, t: number) {
    c.save();
    if (this.cakeImage.complete && this.cakeImage.naturalWidth)
      c.drawImage(this.cakeImage, 267, 177, 66, 62);
    if (this.cakeStage === 0) {
      drawLightHalo(c, 300.5, 185.5, 32 * (1 - this.blow * .7), "#ffd398");
      c.fillStyle = "#ffce6d";
      c.beginPath();
      c.ellipse(
        300.5 + Math.sin(t * 9) * (this.blowing ? 2 : 0.3),
        185.5,
        1.8,
        3.5 * (1 - this.blow * 0.6),
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
      c.fillStyle = "#fff3be";
      c.fillRect(300, 185, 1, 2);
    }
    if (this.cakeCuts > 0) {
      c.save();
      c.beginPath();
      c.ellipse(300, 207, 19, 11, 0, 0, Math.PI * 2);
      c.clip();
      c.strokeStyle = "#b37b87";
      c.lineWidth = 0.65;
      for (const [a, b] of cakeGuides.slice(0, this.cakeCuts)) {
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
      }
      c.restore();
    }
    if (this.mode === "cake" && this.cakeStage === 1) {
      const [a, b] = cakeGuides[this.cakeCuts];
      c.strokeStyle = "#b77d9a";
      c.lineWidth = 0.8;
      c.setLineDash([1.7, 1.7]);
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
      c.setLineDash([]);
      for (const p of [a, b]) {
        c.fillStyle = "#fff0be";
        c.beginPath();
        c.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
        c.fill();
      }
      if (this.cutStart && this.cutEnd) {
        c.strokeStyle = "#fff7e2";
        c.lineWidth = 1.7;
        c.beginPath();
        this.cutStroke.forEach((p, i) =>
          i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y),
        );
        c.stroke();
      }
    }
    if (this.cakeCuts === 3 && this.mode === "cake") {
      c.fillStyle = "#8f6a51";
      c.beginPath();
      c.roundRect(227, 204, 44, 58, 3);
      c.fill();
      c.fillStyle = "#d7ad83";
      c.beginPath();
      c.roundRect(228, 203, 42, 57, 3);
      c.fill();
      c.fillStyle = "#f5e2cf";
      c.beginPath();
      c.roundRect(230, 205, 38, 53, 2);
      c.fill();
      c.fillStyle = "#a8798d";
      c.font = '5px "Microsoft YaHei",sans-serif';
      c.textAlign = "center";
      c.fillText("♡ 周年分享台 ♡", 249, 212);
      cakePlates.forEach((p, i) => {
        if (!this.eaten.has(i) && !(this.cakeStage === 4 && this.eating === i))
          drawCakeSlice(c, p.x, p.y, 0.9, sceneArt.smallMapProps);
        else {
          c.fillStyle = "#fff1da";
          c.beginPath();
          c.ellipse(p.x, p.y + 2, 7, 3.2, 0, 0, Math.PI * 2);
          c.fill();
        }
      });
    }
    if (this.mode === "cake" && this.cakeStage === 4) {
      const time = this.eatTime,
        actor = { x: 339, y: 251 };
      c.save();
      c.translate(actor.x, actor.y);
      c.rotate(
        matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : Math.sin(time * 9) * 0.025,
      );
      this.world.drawAvatarAt(c, 0, 0, 0);
      c.restore();
      const start = cakePlates[this.eating],
        p = Math.min(1, time / 0.65),
        size = time < 1.3 ? 1 : time < 1.9 ? 0.72 : time < 2.5 ? 0.4 : 0;
      if (size)
        drawCakeSlice(
          c,
          start.x + (actor.x - 5 - start.x) * p,
          start.y + (actor.y - 25 - start.y) * p,
          size,
          sceneArt.smallMapProps,
        );
      for (let i = 0; i < 3; i++) {
        const phase = (time + i * 0.5) % 2.2;
        c.fillStyle = ["#dc94b1", "#e4bf75", "#bea7cf"][i];
        c.beginPath();
        c.arc(
          actor.x - 12 + i * 12,
          actor.y - 40 - phase * 7,
          1.5 + Math.sin(phase * 2) * 0.5,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      c.fillStyle = "#92697e";
      c.font = '7px "Microsoft YaHei",sans-serif';
      c.textAlign = "center";
      c.fillText(
        time < 0.7 ? "第一口甜甜，给芙芙" : "好甜呀！一周年快乐 ♡",
        328,
        270,
      );
    }
    c.restore();
  }
}
