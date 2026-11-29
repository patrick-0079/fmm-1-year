import type { Activities } from "./activities";
import type { Hotspot } from "./maps";
import type { World } from "./world";
import { sfx } from "./sound";
import { discoveryFinished, isCourageDiscovery, type CourageDiscoveryId, type CourageDiscoveryState } from "./courage-discovery-state";
import { birdWatchingPlace, discoveryLayers, type DiscoveryAnimation } from "./courage-discovery-art";

type Choice = { title: string; run: () => void };
const birds = "courage-birds";
const apple = "courage-apple-run";
const durations = { straighten: .85, tie: 1.1, feed: 2.8, show: 4.4, turn: .55, water: 2.8, basket: 2.1, bell: 2.1 };

export class CourageDiscoveries {
  private playing = new Map<CourageDiscoveryId, DiscoveryAnimation>();
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private repeatBirds = false;
  private appleLoaded = false;

  constructor(private world: World, private activities: Activities, private read: () => CourageDiscoveryState,
    private advance: (id: CourageDiscoveryId, stage: number) => void) {
    const depth = world.getDepthLayers, tick = world.onTick;
    world.getDepthLayers = () => world.scene === "challenge"
      ? [...depth(), ...discoveryLayers(world, this.read(), this.playing, this.repeatBirds, this.appleLoaded, this.reduced.matches)]
      : depth();
    world.onTick = (dt, time) => {
      tick(dt, time);
      if (world.scene === "challenge" && !world.busy && !world.paused && dt > 0) this.tick(dt);
    };
  }

  leave() {
    this.playing.clear();
    this.appleLoaded = false;
    this.repeatBirds = false;
  }

  private play(id: CourageDiscoveryId, kind: DiscoveryAnimation["kind"]) {
    this.playing.set(id, { kind, elapsed: 0, duration: durations[kind] });
  }

  private tick(dt: number) {
    if ((this.read()[birds] === 1 || this.repeatBirds) && !this.playing.has(birds)
        && Math.hypot(this.world.player.x - birdWatchingPlace.x, this.world.player.y - birdWatchingPlace.y) <= 20) {
      this.repeatBirds = false;
      this.play(birds, "feed");
    }
    for (const [id, motion] of this.playing) {
      motion.elapsed = Math.min(motion.duration, motion.elapsed + dt);
      if (motion.elapsed < motion.duration) continue;
      this.playing.delete(id);
      switch (motion.kind) {
        case "feed":
          this.advance(id, 2);
          break;
        case "show":
          this.advance(id, 1);
          break;
        case "water":
          this.advance(id, 3);
          break;
        case "basket":
        case "bell":
          this.advance(id, 2);
          if (motion.kind === "bell") sfx("checkpoint");
          break;
      }
      const spot = this.world.config.spots.find(s => s.id === id);
      if (["show", "water", "basket", "bell"].includes(motion.kind) && spot && this.activities.showingLocalMenu(spot))
        this.interact(spot);
    }
  }

  interact(spot: Hotspot) {
    if (this.world.scene !== "challenge" || !isCourageDiscovery(spot.id)) return false;
    const id = spot.id, step = this.read()[id] ?? 0, done = discoveryFinished(this.read(), id);
    const menu = (text: string, choices: Choice[] = []) => this.activities.localMenu(spot, text, choices);
    const choice = (title: string, run: () => void): Choice => ({ title, run: () => {
      if (this.world.scene === "challenge" && this.world.inInteractionRange(spot)) run();
    } });
    switch (id) {
      case "courage-hollyhock":
        if (done) menu("花穗在风里微微晃动。竹架上的棉绳还牢牢系着。", [
          choice("轻轻碰一下花穗", () => { this.play(id,"tie"); menu("粉花轻弹了一下，稳稳倚回竹架。"); }),
        ]);
        else if (!step) menu("一枝粉蜀葵被风压向了小径，花茎够不着旁边的竹架。", [
          choice("扶正花茎", () => { this.advance(id,1); this.play(id,"straighten"); this.interact(spot); }),
        ]);
        else menu("扶好的花茎贴着竹架。架旁搭着一根软棉绳。", [
          choice("把棉绳系上竹架", () => { this.advance(id,2); this.play(id,"tie"); menu("芙芙松开手，粉色花穗轻弹了一下。绳结把它托住了。"); }),
        ]);
        break;
      case "courage-birds":
        if (this.playing.has(id)) menu("第一只山雀探头啄着谷籽，枝叶后又传来一声应答。");
        else if (done) menu("籽食环轻轻晃着。两只山雀轮流落下来啄食。", [
          choice("再退到树墩旁看一会", () => this.waitForBirds(true)),
        ]);
        else if (!step) menu("低枝旁摆着一只穿满谷籽的食环。树墩离这里正好几步远。", [
          choice("把籽食环挂上低枝", () => { this.advance(id,1); this.waitForBirds(false); }),
        ]);
        else this.waitForBirds(false);
        break;
      case "courage-theater":
        if (this.playing.has(id)) { menu("幕后的纸轴正在轻轻转动，花影慢慢张开。"); break; }
        menu(done ? "花影停在盛开的那一格。木柄可以再摇一遍。" : "一粒小种子的剪影躺在布幕下方。右边的木柄刚好握得住。", [
          choice(done ? "再放一场花影戏" : "摇动木柄", () => {
            this.play(id,"show"); sfx("flip"); menu("一粒种子醒了，伸出嫩芽，接着舒开两片叶子……");
          }),
        ]);
        break;
      case "courage-sluice": {
        if (this.playing.get(id)?.kind === "water") { menu("溪水沿着木槽的弯道流进土里。"); break; }
        if (step < 2) {
          const next = step + 1;
          menu(step ? "第一段已经对上了，第二段的槽口还朝向小路。" : "干岸上的两段木槽错开了，鸢尾边的土有些干。", [
            choice(step ? "转好第二段木槽" : "转好第一段木槽", () => {
              this.advance(id,next); this.play(id,"turn"); this.interact(spot);
            }),
          ]);
        } else menu(done ? "细水正润着花床，湿润的泥土旁展着鸢尾叶。" : "两个槽口都接好了。抬起上游闸板，水就能流进花床。", [
          choice(done ? "再放一股溪水" : "抬起闸板", () => {
            this.play(id,"water"); menu("木闸抬起，一线溪水沿着接好的木槽往花床流去。");
          }),
        ]);
        break;
      }
      case apple: {
        if (this.playing.has(id)) { menu("木苹果沿着滚道转了过去。"); break; }
        if (!this.appleLoaded && step !== 1) {
          menu(done ? "苹果木牌已经翻起。旁边还有那颗可以反复玩的木苹果。" : "果园里有一颗木头削的小苹果。滚道尽头一边是果篮，一边挂着铜铃。", [
            choice("把木苹果放上滚道", () => { this.appleLoaded = true; this.advance(id,1); this.interact(spot); }),
          ]);
        } else {
          const roll = (route: "basket" | "bell") => {
            this.appleLoaded = false; this.play(id,route);
            menu(route === "basket" ? "芙芙拨好岔片，木苹果顺着长槽滚向果篮。" : "芙芙把岔片拨向另一边，木苹果直奔小铜铃。");
          };
          menu("木苹果在起点等着。拨一下岔片，看看它会滚到哪里。", [
            choice("拨向果篮", () => roll("basket")), choice("拨向铜铃", () => roll("bell")),
          ]);
        }
        break;
      }
    }
    return true;
  }

  private waitForBirds(repeat: boolean) {
    this.repeatBirds = repeat;
    this.activities.close();
    this.world.onToast("走到鸟架左下方的矮树墩旁，给山雀留一点距离。");
  }
}
