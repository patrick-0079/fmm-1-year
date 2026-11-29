import type { Point } from "./core";
import type { WorkshopGame, WorkshopPropPainter } from "./courage-workshop-types";

const pivot = {x:417,y:155}, radius = 40, turn = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

// The puppet is hinged where the calyx meets the stem. Both halves share the
// same paper cutting, so the open flower also lines up when the reel rewinds.
const bloomOutline="M-1 -1 H225 V146 H166 Q125 151 93 119 L85 116 L57 122 L4 123 Z";
let foliage: Path2D | undefined, flowerHead: Path2D | undefined;
function shadow(c:CanvasRenderingContext2D, progress:number, night:boolean, paint:WorkshopPropPainter) {
  const growth=clamp(progress/.74), opening=clamp((progress-.54)/.46);
  c.save();c.translate(251,200);
  c.globalCompositeOperation="multiply";
  c.globalAlpha=night?.88:.78;
  c.shadowColor="#79502d49";c.shadowBlur=1.2;
  c.fillStyle="#76583c";c.beginPath();c.ellipse(0,0,5.4,2.7,-.32,0,turn);c.fill();
  if(growth>0) {
    c.scale(.315*growth,.315*growth);c.translate(-101,-359);
    foliage ??= new Path2D("M-2 -2 H226 V362 H-2 Z "+bloomOutline);
    flowerHead ??= new Path2D(bloomOutline);
    c.save();c.clip(foliage,"evenodd");paint(c,"puppet",0,0,224,360);c.restore();
    c.translate(90,116);c.rotate((1-opening)*-.34);
    c.scale(.08+.92*opening,.17+.83*opening);c.translate(-90,-116);
    c.clip(flowerHead);paint(c,"puppet",0,0,224,360);
  }
  c.restore();
}

export function theaterGame(seen:boolean, night:boolean, paint: WorkshopPropPainter,
  bloom:()=>void):WorkshopGame {
  let rotation = seen ? turn : 0, caught: number | undefined, ended=seen, freshGrip=false;
  function turnBy(amount:number, startNew:boolean) {
    if(!amount)return;
    if(ended && amount>0) { if(!startNew)return; rotation=0; }
    ended=false;
    rotation=Math.max(0,Math.min(turn,rotation+amount));
    if(rotation>=turn-.009) { rotation=turn; ended=true; bloom(); }
  }
  const angleAt=(p:Point)=>Math.atan2(p.y-pivot.y,p.x-pivot.x);
  return {
    title:"花影小剧场",
    get finished() { return ended; },
    replayLabel:"再放一场",
    replay() { rotation=0; ended=false; caught=undefined; freshGrip=false; },
    hint(keys) {
      if(ended)return "幕上的花开了。花影停在最后一幕，这场戏演完了。";
      return keys ? "按住 → 转动木柄，按 ← 倒卷，看看影子怎样开花。" : "握住右侧木柄绕轴转一圈。慢慢转，看种子发芽、长叶、开花。";
    },
    draw(c) {
      // The bearing is bolted to the right-hand stile under the moving crank.
      c.save();c.beginPath();c.roundRect(388,148,30,16,4);c.clip();
      paint(c,"channel",382,113,50,53);c.restore();
      c.save();c.beginPath();c.ellipse(pivot.x,pivot.y,10,9,0,0,turn);c.clip();
      paint(c,"socket",pivot.x-19.1,pivot.y-8.2,37,45);c.restore();
      paint(c,"theater",92,17,322);
      if(night) {
        const lamp=c.createRadialGradient(249,157,8,249,157,81);
        lamp.addColorStop(0,"#ffe2a696");lamp.addColorStop(.67,"#ffdc8633");lamp.addColorStop(1,"#ffdc8600");
        c.fillStyle=lamp;c.fillRect(167,75,164,137);
      }
      shadow(c,rotation/turn,night,paint);
      c.save(); c.translate(pivot.x,pivot.y);
      if(!ended) {
        c.lineWidth=2; c.strokeStyle="#ffe1a791"; c.setLineDash([3,6]);
        c.beginPath(); c.arc(0,0,radius,0,turn); c.stroke(); c.setLineDash([]);
      }
      c.rotate(rotation); paint(c,"crank",-9,-10,60); c.restore();
    },
    pointer(kind,p) {
      const dist=Math.hypot(p.x-pivot.x,p.y-pivot.y);
      if(kind==="down") {
        const grip={x:pivot.x+radius*Math.cos(rotation), y:pivot.y+radius*Math.sin(rotation)};
        if(Math.hypot(p.x-grip.x,p.y-grip.y)<=28) { caught=angleAt(p); freshGrip=true; }
        return;
      }
      if(kind==="cancel" || kind==="up"){caught=undefined;return;}
      if(caught===undefined || dist<12)return;
      const angle=angleAt(p), delta=Math.atan2(Math.sin(angle-caught),Math.cos(angle-caught));
      if(Math.abs(delta)>.001 && Math.abs(delta)<Math.PI*.8) { turnBy(delta,freshGrip); freshGrip=false; }
      caught=angle;
    },
    key(key,repeat) { if(key==="ArrowRight")turnBy(Math.PI/12,!repeat); if(key==="ArrowLeft")turnBy(-Math.PI/12,false); },
  };
}
