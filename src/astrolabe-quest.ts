import { rings, directions, seals, earnedSeals, collectRing, installRings, turnRing, tiltMirror,
  plateAligned, starLit, traceMoonlight, astrolabeHint, type SealId, type AstrolabeState } from "./astrolabe";
import { southNotebook, moonPlate, lightBrick, mirrorSpots, ringSpotId } from "./ruins-map";
import { drawGroundRing, drawMoonPlate, drawLightBoard, drawSouthNotebook } from "./astrolabe-drawing";
import { elderPlaces } from "./elders-data";
import { sfx } from "./sound";
import type { World, DepthLayer } from "./world";
import type { Activities } from "./activities";
import type { Inventory } from "./inventory";
import type { Point } from "./core";

type Choice = {title:string; run:()=>void};

export class AstrolabeQuest {
  private flash = document.querySelector<HTMLElement>(".ruin-stamp-flash")!;
  private known = new Set<SealId>();
  private flashTimer?: ReturnType<typeof setTimeout>;
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");
  constructor(private world:World, private activities:Activities, private inventory:Inventory,
    private memory:()=>AstrolabeState, private listened:()=>boolean,
    private saveMove:(move:(state:AstrolabeState)=>boolean)=>boolean) {
    const available=world.available, depth=world.getDepthLayers;
    world.available=spot=>{
      if (!available(spot)) return false;
      if (spot.id===lightBrick.id) return starLit(this.memory());
      const relic=rings.find(r=>ringSpotId(r.id)===spot.id);
      return !relic || !this.memory().found.includes(relic.id);
    };
    world.getDepthLayers=()=>[...depth(), ...this.layers()];
    this.refresh(false);
  }
  refresh(announce=true) {
    const state=this.memory(), earned=earnedSeals(state,this.listened());
    const fresh=earned.filter(id=>!this.known.has(id));
    this.known=new Set(earned);
    // Reconcile both local records, including a reload between the puzzle save and the grant.
    if (starLit(state) && !this.inventory.has("echoBrooch")) this.inventory.grant("echoBrooch",false);
    if (announce && fresh.length && this.world.scene==="ruins") {
      const stamp=seals.find(s=>s.id===fresh[fresh.length-1])!;
      clearTimeout(this.flashTimer);
      this.flash.hidden=false;
      this.flash.innerHTML='<i aria-hidden="true">'+stamp.mark+'</i><span><small>回声遗迹 · 新印章</small><strong>'+stamp.name+'</strong></span>';
      this.flashTimer=setTimeout(()=>{ this.flash.hidden=true; },2600);
    }
  }
  clearFlash() { clearTimeout(this.flashTimer); this.flash.hidden=true; }
  reset() {
    this.clearFlash();
    this.refresh(false);
  }
  private commit(move:(state:AstrolabeState)=>boolean) {
    let litHere = false;
    const changed = this.saveMove(state => {
      const wasLit = starLit(state);
      const moved = move(state);
      litHere = moved && !wasLit && starLit(state);
      return moved;
    });
    if (litHere) this.inventory.grant("echoBrooch");
    if (changed) this.refresh();
    return changed;
  }
  private exit = () => {
    this.activities.close(); this.world.canvas.focus({preventScroll:true});
  };
  private menu(text:string, choices:Choice[], focusIndex=0, point?:Point) {
    this.activities.menu(text,choices,point,point ? 1.55 : 1);
    const buttons=document.querySelectorAll<HTMLButtonElement>(".activity-actions button");
    buttons[focusIndex]?.focus({preventScroll:true});
  }
  openNotebook() {
    if (!this.inventory.hasNotebook()) return;
    this.exit();
    this.inventory.openNotebook();
  }
  private notebook() {
    const missing=rings.filter(r=>!this.memory().found.includes(r.id));
    const hint=missing.length ? missing.map(r=>r.clue).join("　") : astrolabeHint(this.memory());
    const hasBook = this.inventory.hasNotebook();
    this.menu("南阶的寻环线索 · "+hint+(hasBook ? "" : "　南阶上方的守护者珍藏着一本《遗迹手记》。"),[
      hasBook ? {title:"翻开随身的遗迹手记",run:()=>this.openNotebook()} :
        {title:"去见守护者",run:()=>{this.exit();this.world.visit(elderPlaces.ruins.id);}},
      {title:"收起寻环线索",run:this.exit},
    ]);
  }
  interact(id:string) {
    if(this.world.scene!=="ruins") return false;
    const relic=rings.find(r=>ringSpotId(r.id)===id);
    if(relic) {
      this.exit();
      if(this.commit(state => collectRing(state,relic.id))) {
        sfx("match");this.world.onToast("拾起"+relic.name+" · 拓印 "+this.memory().found.length+"/3");
      }
    } else if(id===southNotebook.id) this.notebook();
    else if(id===moonPlate.id) this.plate();
    else if(id===mirrorSpots[0].id) this.mirrors(0);
    else if(id===mirrorSpots[1].id) this.mirrors(1);
    else if(id===lightBrick.id && starLit(this.memory())) this.mirrors(0);
    else return false;
    return true;
  }
  private plate(focusIndex=0) {
    const state=this.memory(), view={x:moonPlate.x,y:moonPlate.y+40};
    if(plateAligned(state)) {
      this.menu("三道缺口向北相连。月牙满了，地上的光纹一路流向东边的铜镜。",[
        {title:"沿光纹去铜镜",run:()=>{this.exit();this.world.visit(mirrorSpots[0].id);}},
        {title:"离开月相星盘",run:this.exit},
      ],0,view);return;
    }
    if(!state.installed) {
      const full=state.found.length===3;
      this.menu(full?"三枚环的刻纹与盘心的凹槽吻合。":"残缺的星盘留着三圈凹槽。你已找到 "+state.found.length+" / 3 枚环。",[
        full ? {title:"装入三枚星盘环",run:()=>{this.commit(installRings);this.plate();}} :
          {title:"查看南阶书托上的寻环线索",run:()=>this.notebook()},
        {title:"离开月相星盘",run:this.exit},
      ],0,view);return;
    }
    this.menu("盘沿刻着「让月光从盘心流向北面的月牙」。每拨一次，缺口顺时针转动四分之一圈。",[
      ...rings.map((r,i)=>({title:"转"+r.band+"，让缺口朝"+directions[(state.turns[i]+1)%4],run:()=>{
        if(this.commit(latest => turnRing(latest,r.id))) sfx(plateAligned(state)?"echo-star":"flip");
        this.plate(i);
      }})), {title:"离开月相星盘",run:this.exit},
    ],focusIndex,view);
  }
  private mirrors(focusIndex:0|1) {
    const state=this.memory(), view={x:556,y:343};
    if(!plateAligned(state)) {
      this.menu("两面旧铜镜映着天光，月灯却是暗的。先去西边的月相星盘看看。",[{title:"离开铜镜",run:this.exit}],0,view);return;
    }
    if(starLit(state)) {
      this.menu("星纹砖亮起，一弯铜月托着粉色的小星浮出石面。晚安回声胸针已收进你的背包。",[
        {title:"打开背包看看胸针",run:()=>{this.exit();this.inventory.open();}}, {title:"离开月光机关",run:this.exit},
      ],0,view);return;
    }
    const end=traceMoonlight(state.mirrors).points.at(-1)!;
    this.menu(end.y<0?"月灯向右照进上镜，光从北边射出了。目标在左下角。":"光经过两面镜子，落在右边。左下角的星纹砖还没有亮。",[
      ...([0,1] as const).map(i=>({title:"转"+(i===0?"上镜":"下镜")+"，让右端"+(state.mirrors[i]==="/"?"降下来":"抬起来"),run:()=>{
        if(this.commit(latest => tiltMirror(latest,i))) sfx(starLit(state)?"complete":"echo-bell");
        this.mirrors(i);
      }})), {title:"离开铜镜",run:this.exit},
    ],focusIndex,view);
  }
  private layers(): DepthLayer[] {
    if(this.world.scene!=="ruins") return [];
    const state=this.memory(), t=this.reduced.matches?0:performance.now()/1000;
    return [
      {y:0,draw:c=>drawLightBoard(c,state,t)},
      {y:moonPlate.y,draw:c=>drawMoonPlate(c,state)},
      {y:southNotebook.y,draw:drawSouthNotebook},
      ...rings.filter(r=>!state.found.includes(r.id)).map(r=>({
        y:r.y, draw:(c:CanvasRenderingContext2D)=>drawGroundRing(c,r.id,r.x,r.y,Math.hypot(this.world.player.x-r.x,this.world.player.y-r.y)<76,t),
      })),
    ];
  }
}
