import type { Point } from "./core";
import type { WorkshopGame, WorkshopPropPainter } from "./courage-workshop-types";

const pivot = {x:417,y:155}, radius = 40, turn = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

// The silhouette grows directly with the paper roller, including while rewinding.
function shadow(c:CanvasRenderingContext2D, progress:number, night:boolean) {
  c.save();
  c.translate(251,198);
  c.fillStyle = night ? "#795039" : "#68523d";
  c.strokeStyle = c.fillStyle;
  c.shadowColor = "#825e3f60"; c.shadowBlur = 2;
  c.lineCap = "round"; c.lineWidth = 3;
  c.beginPath(); c.ellipse(0,0,6,3,-.34,0,turn); c.fill();
  const growth=clamp(progress/.7), y=-86*growth;
  c.beginPath(); c.moveTo(0,1); c.quadraticCurveTo(-12*growth,y*.55,4*growth,y); c.stroke();
  for (let i=0; i<4; i++) {
    const amount=clamp((progress-.16-i*.105)/.2);
    if (!amount) continue;
    c.save(); c.translate(-3,-15-i*12); c.scale((i%2?1:-1)*amount,amount);
    c.beginPath(); c.moveTo(0,0); c.bezierCurveTo(2,-7,5,-13,10,-15);
    c.lineTo(10,-13); c.lineTo(15,-17); c.lineTo(16,-15); c.quadraticCurveTo(22,-18,29,-18);
    c.quadraticCurveTo(23,-9,19,-7); c.lineTo(20,-6); c.quadraticCurveTo(12,-1,0,0); c.fill();
    c.save(); c.strokeStyle="#d2aa72"; c.globalAlpha=.66; c.lineWidth=.9;
    c.beginPath(); c.moveTo(3,-2); c.quadraticCurveTo(13,-9,24,-15); c.stroke(); c.restore(); c.restore();
  }
  const blossom=clamp((progress-.64)/.36);
  if(blossom) {
    c.save(); c.translate(4,y); c.scale(blossom,blossom);
    for(let i=0;i<6;i++) {
      c.rotate(turn/6);
      c.beginPath(); c.moveTo(0,0); c.bezierCurveTo(-13,-8,-13,-21,-6,-22);
      c.quadraticCurveTo(-2,-24,0,-20); c.bezierCurveTo(6,-27,14,-17,7,-7); c.closePath(); c.fill();
      c.save(); c.strokeStyle="#d2aa72"; c.lineWidth=.9; c.globalAlpha=.58;
      c.beginPath(); c.moveTo(0,-4); c.quadraticCurveTo(-2,-11,-4,-16);
      c.moveTo(1,-5); c.quadraticCurveTo(3,-11,5,-14); c.stroke(); c.restore();
    }
    c.fillStyle="#d9ae6f"; c.beginPath(); c.arc(0,0,4,0,turn); c.fill(); c.restore();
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
    hint(keys) {
      if(ended)return keys ? "幕上的花开了。按 → 从种子再放一场，按 ← 倒放。" : "花开了。顺时针可以从头再放，反转木柄可以倒放。";
      return keys ? "按住 → 转动木柄，按 ← 倒卷，看看影子怎样开花。" : "握住右侧木柄绕轴转一圈。慢慢转，看种子发芽、长叶、开花。";
    },
    draw(c) {
      // A fixed bearing connects the crankshaft to the right post of the stage.
      const bearing=c.createLinearGradient(0,142,0,172);
      bearing.addColorStop(0,"#e3ad5d"); bearing.addColorStop(.24,"#a96d32"); bearing.addColorStop(1,"#654429");
      c.fillStyle=bearing; c.beginPath(); c.moveTo(389,137); c.lineTo(421,145);
      c.quadraticCurveTo(431,153,421,164); c.lineTo(392,179); c.closePath(); c.fill();
      c.strokeStyle="#664826"; c.lineWidth=1.2; c.stroke();
      paint(c,"theater",92,17,322);
      if(night) {
        c.save(); c.fillStyle="#ffc25a43"; c.fillRect(143,82,220,127); c.restore();
      }
      shadow(c,rotation/turn,night);
      c.save(); c.translate(pivot.x,pivot.y);
      c.lineWidth=2; c.strokeStyle="#ffe1a791"; c.setLineDash([3,6]);
      c.beginPath(); c.arc(0,0,radius,0,turn); c.stroke(); c.setLineDash([]);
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
