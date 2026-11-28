import { ruinsForeground } from "./ruins-foreground";
import { visibleMapCovers } from "./map-covers";
import { mapFragment } from "./map-fragment";
import { arcadesIn } from "./town-data";
import { echoes, melody, playEcho, trialEcho, type Echo, type EchoMemory } from "./echoes";
import { townEchoGate, echoAltar, echoPool, ruinsExit, stairLintel } from "./ruins-map";
import { motif, type PixelMotif, panel } from "./arcade-pixels";
import { sfx } from "./sound";
import type { Activities } from "./activities";
import type { Hotspot } from "./maps";
import type { World, DepthLayer } from "./world";
import type { GameId } from "./arcade-engines";
import { drawFlexibleCover } from "./scenery-wind";
import { bakeLightField, type FieldLight } from "./light-field";

const symbols: Record<Echo, PixelMotif> = {leaf:"sprout", bell:"bell", star:"star"};
const trials = arcadesIn("ruins");
const altarNotes = melody.map((note,i)=>({note,x:echoAltar.x+(i-1)*23,y:echoAltar.y-30-(i===1?3:0)}));
const masonry = ruinsForeground.map(({ y: depth, points }) => ({ ...mapFragment(points), depth }));
const options: Echo[] = ["star","leaf","bell"];
const letter = "旧收音机亮起了第 365 盏灯。「芙芙，这一晚，换我们陪你把晚安说完。」";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Relative to the back lip of the painted well. The ripple is clipped to
// the inside of the stone basin, including the nearer edge in perspective.
function drawSpringDrop(c: CanvasRenderingContext2D, time: number) {
  if (time < 0) return;
  const beat = (time + 1) % 18;
  const age = beat >= 9.8 ? beat - 9.8 : beat - 2;
  if (age < 0 || age >= 2.05) return;
  c.save();
  c.translate(echoPool.x - 2, echoPool.y - 12);
  if (age < .96) {
    const grow = Math.min(1, age / .7);
    const fall = Math.max(0, (age - .7) / .26);
    const y = 1.4 + grow * .9 + fall * fall * 3.5;
    c.fillStyle = "#517478";
    c.beginPath();
    c.ellipse(0, y, .45 + grow * .65, .5 + grow * .9 - fall * .45, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#c0d5cb";
    c.fillRect(-.55, y - .7, .85, 1.05);
  } else {
    const ripple = (age - .96) / 1.09;
    c.beginPath();
    c.ellipse(4.5, 5.1, 14.6, 3.45, -.035, 0, Math.PI * 2);
    c.clip();
    if (ripple < .15) {
      c.fillStyle = "#cddecf";
      c.fillRect(-1, 5, 2, 1);
    }
    for (const delay of [0, .23]) {
      const p = (ripple - delay) / (1 - delay);
      if (p <= 0) continue;
      c.globalAlpha = (1 - p) * .85;
      c.lineWidth = .85;
      c.strokeStyle = delay ? "#c4d4bf" : "#94c4c1";
      c.beginPath();
      c.ellipse(0, 5.5, 1.2 + p * 6.8, .55 + p * 1.45, -.06, .24, Math.PI * 1.89);
      c.stroke();
    }
  }
  c.restore();
}

export class EchoRuins {
  private time = 0;
  private broadcastAt = -10;
  private nextDripAfter = 0;
  private lightField?: { progress: string; image: HTMLCanvasElement };
  constructor(private world: World, private activities: Activities,
    private memory: () => EchoMemory, private save: () => void) {
    const available = world.available, depth = world.getDepthLayers, tick = world.onTick, lighting = world.onLighting;
    world.available = spot => available(spot) && (spot.id !== echoPool.id || this.solved);
    world.getDepthLayers = () => [...depth(), ...this.layers()];
    world.onTick = (dt,t) => { tick(dt,t); this.time=t; };
    world.onLighting = c => {
      lighting(c);
      if (world.scene === "ruins") this.drawLights(c);
    };
  }
  private get solved() { return this.memory().played === melody.length; }
  clearEffect() { this.broadcastAt = -10; this.nextDripAfter = 0; }
  discover(id: GameId) {
    if (!Object.hasOwn(trialEcho, id) || this.world.scene !== "ruins") return;
    const rune = trialEcho[id as keyof typeof trialEcho], memory = this.memory();
    if (!memory.found.includes(rune)) {
      memory.found.push(rune);
      this.save();
      sfx(echoes[rune].sound);
      this.world.onToast("抄下「"+echoes[rune].name+"」的石刻 · "+memory.found.length+"/3");
    }
  }
  interact(id: string) {
    if (this.world.scene !== "ruins") return false;
    if (id === echoAltar.id) { this.altar(); return true; }
    if (id === echoPool.id && this.solved) { this.listen(); return true; }
    return false;
  }
  private menu(spot: Hotspot, text: string, actions: {title:string; run:()=>void}[]) {
    this.activities.localMenu(spot, text, actions);
    document.querySelector<HTMLButtonElement>(".activity-actions button")?.focus({preventScroll:true});
  }
  private altar(feedback = "") {
    const state = this.memory(), prefix = melody.slice(0, state.played).map(n=>echoes[n].name).join(" · ");
    const optionsForNotes = options.map(note => ({title:"轻敲「"+echoes[note].name+"」", run:()=> {
      if (!playEcho(state,note)) { this.altar("石灯轻轻摇头。已经响起的音仍在。"); return; }
      sfx(echoes[note].sound); this.save(); this.altar();
    }}));
    const notebook = () => {
      const notes = options.filter(n => state.found.includes(n)).map(n=>echoes[n].inscription);
      const missing = options.filter(n=>!state.found.includes(n)).map(n=>echoes[n].chamber);
      const lines = [...notes, ...(missing.length ? ["待寻："+missing.join("、")+"。"] : [])];
      this.menu(echoAltar, lines.join("　"), [{title:"回到祭坛",run:()=>this.altar()}]);
    };
    if (this.solved) {
      this.menu(echoAltar, "三盏石灯一同亮起。南阶旁的水面浮出了两只小天线，那里似乎还藏着一段声音。",[
        {title:"重读三道铭文",run:notebook}, {title:"去水边看看",run:()=>{this.activities.close();this.world.visit(echoPool.id);}},
      ]); return;
    }
    const ready = state.found.length === melody.length;
    const prompt = ready ? "按碑文提示敲响三枚符号。" : "西、北、东三间石室各有一道铭文，触碰室里的石座即可抄录。";
    this.menu(echoAltar, [feedback, "中央祭坛 · 石刻 "+state.found.length+"/3。", prompt, prefix && "已经奏响："+prefix+"。"].filter(Boolean).join(" "), [
      ...(ready ? optionsForNotes : []), {title:"翻阅石刻拓本",run:notebook},
      {title:"离开祭坛",run:()=>this.activities.close()},
    ]);
  }
  private listen() {
    this.broadcastAt = this.time; sfx("echo-broadcast");
    this.nextDripAfter = this.world.ambientTime + 6;
    if (!this.memory().listened) { this.memory().listened = true; this.save(); }
    this.menu(echoPool, letter, [{title:"再听一遍收音机里的晚安",run:()=>this.listen()},{title:"离开水边的收音机",run:()=>this.activities.close()}]);
  }
  private layers(): DepthLayer[] {
    if (this.world.scene === "town") {
      return [{y:townEchoGate.y+1,draw:c=>{
        this.label(c,townEchoGate.x,townEchoGate.y-57,"旧矿道 · 回声遗迹");
      }}];
    }
    if (this.world.scene !== "ruins") return [];
    return [
      ...visibleMapCovers(this.world, masonry),
      ...trials.map(([id, game]) => ({y:game.y, draw:(c:CanvasRenderingContext2D)=>{
        const note=trialEcho[id as keyof typeof trialEcho];
        this.carving(c,game.x,game.y,note);
        this.label(c,game.x,game.y+6,game.short);
      }})),
      {y:0,draw:c=>{
        for(const {note,x,y} of altarNotes) {
          panel(c,x-7,y-7,14,14,"#465c59","#374a4a","#acac87");
          motif(c,symbols[note],x,y,10);
        }
        this.label(c,echoAltar.x,echoAltar.y-49,"回声祭坛");
        this.label(c,ruinsExit.x,ruinsExit.y-3,"南阶 · 回小镇");
      }},
      {y:499, draw:(c:CanvasRenderingContext2D)=>drawFlexibleCover(c,this.world,stairLintel,reduced.matches)},
      {y:echoPool.y+3,draw:(c:CanvasRenderingContext2D)=>{
        const well=this.world.echoWell;
        if (well?.naturalWidth) {
          const h=50*well.naturalHeight/well.naturalWidth;
          c.drawImage(well,echoPool.x-25,echoPool.y+4-h,50,h);
          if (!reduced.matches && this.time - this.broadcastAt >= 6) {
            drawSpringDrop(c, this.world.ambientTime - this.nextDripAfter);
          }
        }
        if (this.solved) this.receiver(c);
      }},
    ];
  }
  private drawLights(c:CanvasRenderingContext2D) {
    const {found,played}=this.memory();
    if (!found.length) return;
    const progress=found.join(",")+":"+played, {width,height}=this.world.config;
    if (progress !== this.lightField?.progress) {
      const lights:FieldLight[]=trials.flatMap(([id,game])=>{
        const note=trialEcho[id as keyof typeof trialEcho];
        return found.includes(note) ? [{x:game.x,y:game.y-15,radius:44,color:echoes[note].color}] : [];
      });
      for (const {note,x,y} of altarNotes.slice(0,played))
        lights.push({x,y,radius:41,color:echoes[note].color});
      if (this.solved) lights.push({x:echoPool.x,y:echoPool.y-9,radius:55,color:"#a1eadb"});
      this.lightField={progress,image:bakeLightField(width,height,lights).glow};
    }
    c.save();
    c.imageSmoothingEnabled=true;
    c.globalCompositeOperation="screen";
    c.globalAlpha=.77;
    c.drawImage(this.lightField.image,0,0,width,height);
    c.restore();
  }
  private carving(c:CanvasRenderingContext2D,x:number,y:number,note:Echo) {
    panel(c,x-12,y-5,24,9,"#566965","#354843","#a6aca0");
    panel(c,x-9,y-23,18,21,"#344d50","#203d42","#8d9e88");
    motif(c,symbols[note],x,y-13,12);
  }
  private label(c:CanvasRenderingContext2D,x:number,y:number,text:string) {
    c.save();c.font='8px "Microsoft YaHei",sans-serif';c.textAlign="center";
    const w=c.measureText(text).width+10;
    c.fillStyle="#203a3cf0";c.fillRect(x-w/2,y-1,w,12);
    c.fillStyle="#eadfbb";c.fillText(text,x,y+8);c.restore();
  }
  private receiver(c:CanvasRenderingContext2D) {
    const {x,y}=echoPool, age=this.time-this.broadcastAt;
    c.save();c.translate(x,y);
    c.strokeStyle="#e3cda1";c.lineWidth=1.5;
    c.beginPath();c.moveTo(-2,-18);c.lineTo(-6,-23);c.moveTo(2,-18);c.lineTo(6,-23);c.stroke();
    panel(c,-10,-18,20,14,"#649291","#314c53","#bfe4ce");
    panel(c,-7,-15,14,8,"#263f48","#4f7673","#94c6ae");
    c.fillStyle="#d5ffe3";c.fillRect(-4,-12,2,2);c.fillRect(2,-12,2,2);
    if(age>=0 && age<6) for(let i=0;i<12;i++){
      const p=reduced.matches ? 0.5 : (age*.18+i/12)%1, a=i*2.4;
      c.globalAlpha=1-p;c.fillStyle=i%2?"#b5f8dd":"#ffe2ab";
      c.fillRect(Math.cos(a)*(7+p*26),-13+Math.sin(a)*(4+p*13)-p*14,2,2);
    }
    c.restore();
  }
}
