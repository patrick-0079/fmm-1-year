import type { Activities } from "./activities";
import type { Hotspot } from "./maps";
import type { World } from "./world";
import { sfx } from "./sound";
import { isCourageDiscovery, type CourageDiscoveryId, type CourageDiscoveryState } from "./courage-discovery-state";
import { birdWatchingPlace, discoveryLayers, type DiscoveryAnimation } from "./courage-discovery-art";
import { createWaterAppleGame } from "./courage-water-apple-game";
import { bellStrike } from "./courage-apple-track";
import { flowerGame, birdGame } from "./courage-flower-bird-game";
import { theaterGame } from "./courage-theater-game";
import { drawWorkshopProp } from "./courage-workshop-art";
import { mountGardenWorkshop } from "./courage-workshop";
import type { WorkshopGame } from "./courage-workshop-types";

const birds = "courage-birds";
const durations = { straighten:.85, tie:1.1, feed:2.8, show:4.4, turn:.55, water:2.8, basket:2.1, bell:2.1 };

export class CourageDiscoveries {
  private playing = new Map<CourageDiscoveryId,DiscoveryAnimation>();
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private repeatBirds = false;
  private appleLoaded = false;

  constructor(private world:World, private activities:Activities, private read:()=>CourageDiscoveryState,
    private advance:(id:CourageDiscoveryId,step:number)=>void) {
    const depth=world.getDepthLayers, tick=world.onTick;
    world.getDepthLayers=()=>world.scene==="challenge"
      ? [...depth(),...discoveryLayers(world,this.read(),this.playing,this.repeatBirds,this.appleLoaded,this.reduced.matches)] : depth();
    world.onTick=(dt,t)=>{
      tick(dt,t);
      if(dt>0 && world.scene==="challenge" && !world.busy && (!world.paused || activities.gardenWorkshopOpen))this.tick(dt);
    };
  }
  leave() { this.playing.clear(); this.repeatBirds=false; this.appleLoaded=false; }

  private play(id:CourageDiscoveryId, kind:DiscoveryAnimation["kind"]) {
    this.playing.set(id,{kind,elapsed:0,duration:durations[kind]});
  }
  private tick(dt:number) {
    const w=this.world;
    if(!w.paused && (this.read()[birds]===1 || this.repeatBirds) && !this.playing.has(birds) &&
      Math.hypot(w.player.x-birdWatchingPlace.x,w.player.y-birdWatchingPlace.y)<=20) {
      this.repeatBirds=false; this.play(birds,"feed");
    }
    for(const [id,m] of this.playing) {
      const previous=m.elapsed;
      m.elapsed=Math.min(m.duration,m.elapsed+dt);
      if(m.kind==="bell" && previous<m.duration*bellStrike && m.elapsed>=m.duration*bellStrike)sfx("checkpoint");
      if(m.elapsed<m.duration)continue;
      this.playing.delete(id);
      if(m.kind==="feed" || m.kind==="basket" || m.kind==="bell")this.advance(id,2);
      if(m.kind==="water")this.advance(id,3);
    }
  }
  interact(spot:Hotspot) {
    const id=spot.id;
    if(this.world.scene!=="challenge" || !isCourageDiscovery(id))return false;
    if(this.playing.has(id) && ["feed","water","basket","bell"].includes(this.playing.get(id)!.kind))return true;
    const saved=this.read()[id] ?? 0;
    let game:WorkshopGame;
    if(id==="courage-hollyhock") {
      game=flowerGame(saved,drawWorkshopProp,step=>{
        this.advance(id,step); this.play(id,step===1?"straighten":"tie");
      });
    } else if(id===birds) {
      game=birdGame(saved,drawWorkshopProp,()=>{
        this.advance(id,1); this.repeatBirds=saved===2; this.activities.close();
        this.world.onToast("走到鸟架左下方的矮树墩旁，给山雀留一点距离。");
      });
    } else if(id==="courage-theater") {
      game=theaterGame(saved===1,this.world.currentPhase==="night",drawWorkshopProp,()=>{
        this.advance(id,1); sfx("flip");
      });
    } else {
      game=createWaterAppleGame(id,saved,(motion,step)=>{
        if(motion==="load") { this.appleLoaded=true; this.advance(id,step); return; }
        if(motion==="turn")this.advance(id,step);
        if(motion==="basket" || motion==="bell")this.appleLoaded=false;
        this.play(id,motion);
      },drawWorkshopProp,this.appleLoaded);
    }
    this.activities.workbench(game.title,(root,status)=>mountGardenWorkshop(root,status,this.world,id,game),"garden-workshop");
    return true;
  }
}
