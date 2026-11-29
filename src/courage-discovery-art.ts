import type { Point } from "./core";
import type { World, DepthLayer } from "./world";
import type { CourageDiscoveryId, CourageDiscoveryState } from "./courage-discovery-state";

type Ink = CanvasRenderingContext2D;
export interface DiscoveryAnimation {
  kind: "straighten" | "tie" | "feed" | "show" | "turn" | "water" | "basket" | "bell";
  elapsed: number;
  duration: number;
}
export const birdWatchingPlace = { x: 140, y: 232 };
const clamp = (v: number) => Math.max(0, Math.min(1,v));
const ease = (v: number) => { const p = clamp(v); return p*p*(3-2*p); };

function ellipse(c: Ink, x: number, y: number, rx: number, ry: number, color: string, angle = 0) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,Math.PI*2); c.fill();
}
function stroke(c: Ink, d: string, color: string, width: number) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round";
  c.stroke(new Path2D(d));
}
function shape(c: Ink, d: string, color: string) { c.fillStyle=color; c.fill(new Path2D(d)); }

function hollyhock(c: Ink, art: HTMLImageElement | undefined, step: number, motion: DiscoveryAnimation | undefined, reduced: boolean) {
  if (!art?.naturalWidth) return;
  const progress = motion ? motion.elapsed / motion.duration : 1;
  const raised = motion?.kind === "straighten" && !reduced ? ease(progress) : step ? 1 : 0;
  const bounce = motion?.kind === "tie" && !reduced ? Math.sin(progress*12)*Math.exp(-4*progress)*.13 : 0;
  // Rotate the actual illustrated stem around its root. All frames use the painting's 15:16 scale.
  c.save(); c.translate(202.5,753.75); c.rotate(-.68*raised+bounce); c.scale(.9375,.9375);
  c.drawImage(art,0,0,130,150,-30,-141,130,150); c.restore();
  if (step >= 2) {
    stroke(c,"M186 704 Q193 709 200 702 M186 707 Q194 711 200 705 M193 707 q6 -10 10 -6 q3 3 -9 6 q-8 -6 -9 -2 q-1 2 8 2 l-6 6 m6 -6 6 5","#916c39",2.6);
    stroke(c,"M186 704 Q193 709 200 702 M193 707 q6 -10 10 -6 q3 3 -9 6 l-6 6","#f2ddb0",1.15);
  }
}

function seedRing(c: Ink, t: number) {
  c.save(); c.translate(222,126); c.rotate(Math.sin(t*1.5)*.026);
  stroke(c,"M0 1 L0 15","#5e4630",1.5);
  c.strokeStyle="#805b30"; c.lineWidth=5; c.beginPath(); c.ellipse(0,24,11,12,0,0,Math.PI*2); c.stroke();
  for (let i=0;i<24;i++) {
    const a=i*Math.PI/12;
    ellipse(c,Math.cos(a)*10.7,24+Math.sin(a)*12,1.65,2,i%3 ? "#e8bd68" : "#bc7d36",a);
  }
  c.restore();
}

function bird(c: Ink, art: HTMLImageElement, i: number, x: number, y: number, peck: number, flying: boolean) {
  c.save(); c.translate(x,y); c.rotate((i ? -.16 : .16)*peck);
  c.scale(.9375,.9375*(flying ? .88 : 1));
  c.drawImage(art,i ? 40 : 0,152,36,32,i ? -15 : -18,i ? -26 : -27,36,32); c.restore();
}

function birds(c: Ink, art: HTMLImageElement | undefined, stage: number, motion: DiscoveryAnimation | undefined, repeat: boolean, time: number, reduced: boolean) {
  const t = reduced ? 0 : time;
  if (!stage) {
    // The unused ring rests flat on the stump cap, with the loop facing the player.
    c.save(); c.translate(142,189); c.scale(.88,.54); c.translate(-222,-150);
    seedRing(c,0); c.restore();
    return;
  }
  seedRing(c,t);
  if (!motion && (stage === 1 || repeat)) {
    const at = birdWatchingPlace;
    c.save(); c.strokeStyle="#fff0aa"; c.lineWidth=1.5; c.setLineDash([4,4]);
    c.beginPath(); c.ellipse(at.x,at.y,12+Math.sin(t*2),5.4,0,0,Math.PI*2); c.stroke(); c.restore();
    return;
  }
  if (!art?.naturalWidth) return;
  const elapsed=motion?.elapsed ?? 9;
  for (let i=0;i<2;i++) {
    const start=i*1.2;
    if (elapsed<start) continue;
    const p=reduced ? 1 : ease((elapsed-start)/.9);
    const visiting = !motion && !reduced ? .5+.5*Math.cos(t*.55) : 0;
    const secondHop = i ? ease((visiting-.35)/.35) : 0;
    const x=(i ? 281-50*secondHop : 217)+(1-p)*(i ? 36 : -75);
    const y=(i ? 185-43*secondHop : 143)-(1-p)*49-Math.sin(p*Math.PI)*12-Math.sin(secondHop*Math.PI)*16;
    bird(c,art,i,x,y,p===1 ? Math.max(0,Math.sin(t*3+i*2)):0,p<1 || (secondHop>0 && secondHop<1));
  }
}

function theater(c: Ink, done: boolean, motion: DiscoveryAnimation | undefined, night: boolean, reduced: boolean) {
  const p = motion ? motion.elapsed/motion.duration : done ? 1 : 0;
  const growth = reduced && motion ? Math.floor(p*3)/3 : p;
  c.save();
  // The cloth corners follow the projection of the painted wooden frame.
  c.transform(1,.065,-.012,1,720,94);
  const cloth = c.createLinearGradient(0,0,0,38);
  cloth.addColorStop(0,night ? "#dbac66" : "#dcb875"); cloth.addColorStop(.51,night ? "#ffe2a6" : "#f8dfaa");
  cloth.addColorStop(1,night ? "#d7a066" : "#e4c48b");
  shape(c,"M0 0 L59 0 L59 36 L0 36Z", "#d4a768");
  c.fillStyle=cloth; c.fillRect(.5,.6,58,34.8);
  for(let i=0;i<8;i++) stroke(c,`M2 ${i*4.4+2} q22 -1.2 54 .2`, "#96774216",.55);
  const ink=night ? "#784d39" : "#806448";
  ellipse(c,28,28,3.7,2.1,ink,-.4);
  const stem=ease(growth/.52);
  const top=27-stem*20;
  if (stem) stroke(c,`M28 28 Q29 21 27 ${top}`,ink,1.8);
  for(let i=0;i<2;i++) {
    const s=ease((growth-.29-i*.13)/.22);
    if(!s) continue;
    c.save(); c.translate(27.8,22-i*5); c.scale((i ? -1:1)*s,s);
    shape(c,"M0 0 Q4 -8 12 -7 Q11 0 0 0Z",ink); c.restore();
  }
  const bloom=ease((growth-.68)/.28);
  if(bloom) {
    for(let i=0;i<6;i++){const a=i*Math.PI/3; ellipse(c,27+Math.cos(a)*4*bloom,top+Math.sin(a)*3.7*bloom,2.7*bloom,2.2*bloom,ink,a);}
    ellipse(c,27,top,2.5*bloom,2*bloom,night ? "#f9cf78" : "#dfc287");
  }
  c.restore();
  if(motion && !reduced) {
    const a=p*Math.PI*8; const x=799+3*Math.cos(a), y=125+7*Math.sin(a);
    stroke(c,`M798 124 L${x} ${y} l12 2`,"#704720",3.6);
    ellipse(c,x+12,y+2,4.5,2.35,"#c9974c",.16);
  }
}

function woodenChannel(c: Ink, x: number, y: number, length: number, angle: number) {
  c.save(); c.translate(x,y); c.rotate(angle);
  shape(c,`M0 -4 L${length} -4 L${length} 4 L0 4Z`,"#8f6238");
  stroke(c,`M0 -4 L${length} -4 M0 3.5 L${length} 3.5`,"#d8aa6a",1.75);
  stroke(c,`M2 -1 L${length-2} -1`,"#68472c",1); c.restore();
}
function sluice(c: Ink, stage: number, motion: DiscoveryAnimation | undefined, time: number, reduced: boolean) {
  const p = motion ? motion.elapsed/motion.duration : 1;
  const turn = motion?.kind==="turn" && !reduced ? (1-ease(p)) : 0;
  // Two short movable channels share a hinge with the fixed wooden outlet.
  woodenChannel(c,944,308,20,stage<1 ? .14 : .89-(stage===1 ? turn*.75 : 0));
  woodenChannel(c,956,323,25,stage<2 ? 1.70 : .92+(stage===2 ? turn*.78 : 0));
  const flow=motion?.kind==="water";
  const lift = flow ? ease(p/.22) : stage>=3 ? .36 : 0;
  c.save(); c.translate(0,-5*lift);
  shape(c,"M934 296 L956 294 L956 299 L934 302Z","#8e613d");
  stroke(c,"M935 297 L955 295","#e5b575",1.5); c.restore();
  if(stage<3 && !flow) return;
  const reach = flow ? ease(p/.68) : 1;
  const points: Point[]=[{x:945,y:306},{x:957,y:323},{x:972,y:342},{x:971,y:354},{x:980,y:363},{x:992,y:366}];
  c.save();
  const intensity=flow ? .95 : .60;
  c.globalAlpha=intensity;
  c.strokeStyle="#6ea9b1"; c.lineWidth=flow ? 3.8 : 2.3; c.lineCap="round"; c.lineJoin="round"; c.beginPath(); c.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++) {
    const q=clamp(reach*(points.length-1)-(i-1)), a=points[i-1], b=points[i];
    c.lineTo(a.x+(b.x-a.x)*q,a.y+(b.y-a.y)*q); if(q<1) break;
  }
  c.stroke(); c.strokeStyle="#d6f2df"; c.lineWidth=1.1; c.setLineDash([3,7]); c.lineDashOffset=reduced ? 0 : -time*10; c.stroke();
  c.restore();
  const wet=stage>=3 ? 1 : ease((p-.58)/.36);
  if(wet) {
    ellipse(c,989,366,13*wet,3.5*wet,"#73563166");
    c.save(); c.translate(984,366); c.scale(wet,wet);
    shape(c,"M0 0 Q-3 -10 -12 -13 Q-9 -4 0 0 M1 0 Q3 -16 13 -19 Q7 -6 1 0 M0 0 Q-4 -12 -2 -18 Q3 -8 0 0","#4c733d");
    stroke(c,"M0 0 Q6 -12 12 -17","#9eb860",1.2); c.restore();
  }
}

function woodenApple(c: Ink, x: number, y: number, angle: number) {
  c.save(); c.translate(x,y); c.rotate(angle);
  shape(c,"M0 -6 C5 -10 11 -4 7 3 Q3 10 0 7 Q-4 9 -7 2 C-11 -5 -5 -10 0 -6Z","#9d492f");
  shape(c,"M0 -5 C6 -9 9 -2 5 3 Q3 7 0 6 Q-4 7 -6 1 Q-8 -5 -3 -6Z","#d87144");
  stroke(c,"M-5 -2 Q-3 -6 -1 -5 M-4 2 Q-3 4 -1 4","#edac70",.95);
  stroke(c,"M0 -6 Q0 -9 3 -11","#745133",1.4); shape(c,"M1 -8 Q-6 -13 -6 -9 Q-2 -6 1 -8","#79934b"); c.restore();
}
function appleRun(c: Ink, stage: number, motion: DiscoveryAnimation | undefined, loaded: boolean, reduced: boolean) {
  const p = motion ? motion.elapsed/motion.duration : 0;
  const bell=motion?.kind === "bell";
  const fork=bell ? -.40 : .13;
  c.save(); c.translate(1301,513); c.rotate(fork);
  shape(c,"M-7 -2 L9 -1 L11 2 L-7 2Z","#c49352"); stroke(c,"M-7 -2 L9 -1","#f4c57c",1.2); c.restore();
  if(motion) {
    const path = bell ? [[1200,476],[1246,489],[1254,501],[1298,511],[1336,491]] : [[1200,476],[1246,489],[1254,501],[1298,511],[1340,535]];
    const along = clamp(p/.80)*(path.length-1), i=Math.min(path.length-2,Math.floor(along));
    const q=along-i, a=path[i], b=path[i+1], hop=i===3 ? Math.sin(q*Math.PI)*12 : 0;
    const x=a[0]+(b[0]-a[0])*q, y=a[1]+(b[1]-a[1])*q-hop;
    if(!reduced || p>.7) woodenApple(c,x,y,reduced ? 0 : along*3);
    if(bell && p>.76) {
      const ripple=clamp((p-.76)/.24);
      c.save(); c.globalAlpha=1-ripple; c.strokeStyle="#ffdd91"; c.lineWidth=1.5;
      c.beginPath(); c.arc(1338,495,9+ripple*9,-1.2,.25); c.stroke(); c.restore();
    }
  } else if(loaded || stage===1) woodenApple(c,1200,476,0);
  else woodenApple(c,1188,514,-.15);
  if(stage>=2 || (motion && p>.76)) {
    c.save(); c.translate(1210,518); c.rotate(-.08);
    if (stage<2 && !reduced) c.scale(1,ease((p-.76)/.24));
    stroke(c,"M0 1 L0 12","#79603e",2.4);
    shape(c,"M-8 -8 Q-9 -10 -6 -10 L7 -10 Q9 -10 9 -7 L9 2 L-8 2Z","#97663c");
    stroke(c,"M-7 -8 L7 -8","#efbf78",1.25);
    ellipse(c,0,-3.4,3.2,2.9,"#edaa6b"); stroke(c,"M0 -6 q0 -2 2 -2","#617a3a",1.2); c.restore();
  }
}

export function discoveryLayers(world: World, state: CourageDiscoveryState, playing: ReadonlyMap<CourageDiscoveryId, DiscoveryAnimation>,
  repeatBirds: boolean, appleLoaded: boolean, reduced: boolean): DepthLayer[] {
  const t=world.ambientTime, night=world.currentPhase==="night", view=world.visibleArea;
  const visible=(x:number,y:number) => x>=view.x-130 && y>=view.y-130 && x<=view.x+view.w+130 && y<=view.y+view.h+130;
  const layers: DepthLayer[]=[];
  if(visible(194,707)) layers.push({y:810*.9375+.2,draw:c=>hollyhock(c,world.courageHollyhock,state["courage-hollyhock"]??0,playing.get("courage-hollyhock"),reduced)});
  if(visible(192,187)) layers.push({y:(state["courage-birds"] ? 219 : 224)*.9375+.25,draw:c=>birds(c,world.courageHollyhock,state["courage-birds"]??0,playing.get("courage-birds"),repeatBirds,t,reduced)});
  if(visible(760,143)) layers.push({y:178*.9375+.2,draw:c=>theater(c,!!state["courage-theater"],playing.get("courage-theater"),night,reduced)});
  if(visible(950,330)) layers.push({y:354*.9375+.2,draw:c=>sluice(c,state["courage-sluice"]??0,playing.get("courage-sluice"),t,reduced)});
  if(visible(1254,523)) layers.push({y:587*.9375+.2,draw:c=>appleRun(c,state["courage-apple-run"]??0,playing.get("courage-apple-run"),appleLoaded,reduced)});
  return layers;
}
