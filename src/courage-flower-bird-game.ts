import type { Point } from "./core";
import type { WorkshopGame, WorkshopPropPainter } from "./courage-workshop-types";

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));

function guide(c: CanvasRenderingContext2D, p: Point, radius: number) {
  c.save();
  c.strokeStyle = "#fff3c9"; c.shadowColor = "#68552c"; c.shadowBlur = 3;
  c.setLineDash([3, 4]); c.lineWidth = 1.6;
  c.beginPath(); c.arc(p.x, p.y, radius, 0, Math.PI * 2); c.stroke(); c.restore();
}
function cord(c: CanvasRenderingContext2D, points: Point[], width: number) {
  c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
  points.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
  c.strokeStyle = "#705239"; c.lineWidth = width + 1.6; c.stroke();
  c.strokeStyle = "#e6c797"; c.lineWidth = width; c.stroke();
  c.strokeStyle = "#fff0ca"; c.setLineDash([2, 4]); c.lineWidth = 1; c.stroke(); c.setLineDash([]);
}

export function flowerGame(saved: number, paint: WorkshopPropPainter, advance: (step: number) => void): WorkshopGame {
  const root = {x:267, y:242}, loose = {x:147, y:207};
  const support = {x:272,y:74};
  const wraps = [{x:294,y:148}, {x:253,y:137}, {x:290,y:133}];
  let stage = saved, angle = stage ? 0 : 1.04, next = 0, sway = 0;
  let hand: Point | undefined, gripAngle = angle;
  let gripOffset = {x:0,y:0};
  const blossom = () => ({x:root.x + Math.sin(angle) * 143, y:root.y - Math.cos(angle) * 143});
  function upright() { angle = 0; hand = undefined; stage = 1; advance(1); }
  function tied() { hand = undefined; stage = 2; sway = 1; advance(2); }
  return {
    title: "扶起蜀葵",
    hint(keys) {
      if (stage === 2) return keys ? "绳结系好了。按空格轻碰花穗。" : "棉绳已经系紧。碰一碰花穗，看它轻轻弹起。";
      if (!stage) return keys ? "按 ← 慢慢扶起花茎，靠到竹架上。" : "捧住倒下的粉色花穗，向左上方扶到竹架旁。";
      return keys ? ["按 → 把棉绳送到竹架边。", "按 ← 绕过花茎。", "按 → 拉紧绳结。"][next]
        : next ? "跟着亮起的位置绕过花茎，再把绳尾拉紧。" : "从线轴拖出棉绳，沿亮点绕过花茎和竹架。";
    },
    draw(c) {
      c.save();
      c.lineCap = "round";
      for (const [x,y,tx,ty] of [[276,243,280,35],[213,237,280,88]]) {
        const poles = c.createLinearGradient(x-3,0,x+4,0);
        poles.addColorStop(0,"#725e35"); poles.addColorStop(.5,"#d4b47a"); poles.addColorStop(1,"#977641");
        c.strokeStyle = poles; c.lineWidth = 6; c.beginPath(); c.moveTo(x,y); c.lineTo(tx,ty); c.stroke();
        for(let i=1; i<6; i++) {
          const k=i/6, a=x+(tx-x)*k, b=y+(ty-y)*k;
          c.fillStyle="#817048"; c.fillRect(a-3.4,b,6.8,2);
        }
      }
      paint(c,"spool",62,181,88);
      c.save(); c.translate(root.x,root.y); c.rotate(angle + Math.sin(sway*12)*sway*.065);
      paint(c,"flower",-47,-199,94,199); c.restore();
      if (stage === 2) {
        cord(c,[{x:258,y:140},{x:280,y:138},{x:282,y:133},{x:261,y:137},{x:276,y:142},{x:288,y:150}],3);
      } else if (stage === 1) {
        cord(c,[loose,...wraps.slice(0,next),hand ?? {x:loose.x+9,y:loose.y+4}],2.8);
        guide(c,hand || next ? wraps[next] : loose,9);
        if (!hand && !next) guide(c,wraps[0],8);
      } else if (!hand) { guide(c,blossom(),15); guide(c,support,9); }
      c.restore();
    },
    pointer(kind,p) {
      if(kind === "cancel") { if(!stage && hand)angle=gripAngle; hand=undefined; if(stage===1)next=0; return; }
      if(kind === "down") {
        if(stage===2) { if(distance(p,blossom())<69)sway=1; return; }
        if(!stage) {
          const tip=blossom();
          if(distance(p,tip)<=67){
            hand=p; gripAngle=angle; gripOffset={x:tip.x-p.x,y:tip.y-p.y};
          }
        } else if(distance(p,next?wraps[next-1]:loose)<=34) hand=p;
        return;
      }
      if (!hand) return;
      hand=p;
      if(!stage) {
        const tip={x:p.x+gripOffset.x,y:p.y+gripOffset.y};
        const direction=Math.atan2(tip.x-root.x,root.y-tip.y);
        angle=tip.y>=root.y ? gripAngle : clamp(direction,-.06,1.26);
        if(kind==="up") {
          if(Math.abs(direction)<.25 && distance(tip,support)<=54)upright();
          else angle=gripAngle;
        }
      } else if(stage===1 && distance(p,wraps[next])<=18) {
        if(++next===wraps.length) { tied(); return; }
      }
      if(kind==="up") { hand=undefined; if(stage===1)next=0; }
    },
    key(key) {
      if(stage===2) { if(key===" " || key==="Enter")sway=1; return; }
      if(!stage && (key==="ArrowLeft" || key==="ArrowUp")) {
        angle=clamp(angle-.18,0,1.25); if(angle<.08)upright();
      } else if(stage===1 && key===["ArrowRight","ArrowLeft","ArrowRight"][next]) {
        if(++next===wraps.length)tied();
      }
    },
    update(dt) {
      if(sway===0)return false;
      sway=Math.max(0,sway-dt); return true;
    },
  };
}

export function birdGame(saved: number, paint: WorkshopPropPainter, hang: () => void): WorkshopGame {
  const stump={x:88,y:142}, twig={x:385,y:56}, waiting=saved>=1;
  let loop={...stump}, held=false, perched=waiting;
  function place() { held=false; perched=true; hang(); }
  return {
    title: "山雀来吃饭",
    hint(keys) {
      if(perched) return keys ? "食环挂好了。按 ↓ 退回林间，再走到矮树墩旁看鸟。" : "轻向下拉一拉食环，再走到树墩旁等山雀。";
      if(keys) {
        if(!held)return "按空格拿起树墩上的籽食环。";
        if(distance(loop,twig)<31)return "绳圈对准枝钩了，按空格挂稳。";
        const dx=twig.x-loop.x, dy=twig.y-loop.y;
        const horizontal=Math.abs(dx)>15 ? dx>0 ? "右" : "左" : "";
        const vertical=Math.abs(dy)>15 ? dy>0 ? "下" : "上" : "";
        return `枝钩在${horizontal}${vertical}方，用方向键移动绳圈。`;
      }
      return "拿起树墩上的籽食环，把绳圈挂到右上方的枝钩。";
    },
    draw(c,t) {
      c.save();
      c.strokeStyle="#745535"; c.lineWidth=3; c.lineCap="round";
      c.beginPath(); c.moveTo(397,44); c.quadraticCurveTo(386,45,twig.x,twig.y); c.stroke();
      if(!perched && !held) {
        c.save(); c.translate(stump.x,stump.y+20); c.rotate(-.14);
        paint(c,"ring",-27,-12,54,28); c.restore();
      } else {
        const at=perched ? twig : loop;
        c.save(); c.translate(at.x,at.y); if(perched)c.rotate(Math.sin(t*1.6)*.023);
        paint(c,"ring",-25,-3,50); c.restore();
      }
      if(!perched) guide(c,twig,10);
      if(saved===2) { paint(c,"bird",twig.x-64,twig.y+1,53); }
      c.restore();
    },
    pointer(kind,p) {
      if(kind==="cancel") { held=false; loop={...stump}; return; }
      if(kind==="down") {
        const at=perched ? twig : loop;
        held=Math.hypot(p.x-at.x,p.y-(at.y+32))<47; return;
      }
      if(!held)return;
      if(perched) { if(kind==="up") { held=false; if(p.y>twig.y+43)place(); } return; }
      loop={x:clamp(p.x,16,584),y:clamp(p.y-30,8,205)};
      if(kind==="up") {
        if(distance(loop,twig)<28 || distance(p,twig)<23)place();
        else {held=false; loop={...stump};}
      }
    },
    key(key,repeat) {
      if(perched) { if(key==="ArrowDown" && !repeat)place(); return; }
      if(key===" " || key==="Enter") {
        if(repeat)return;
        if(!held)held=true; else if(distance(loop,twig)<31)place();
        return;
      }
      if(!held)return;
      if(key==="ArrowRight")loop.x=clamp(loop.x+18,16,584);
      if(key==="ArrowLeft")loop.x=clamp(loop.x-18,16,584);
      if(key==="ArrowUp")loop.y=clamp(loop.y-18,8,205);
      if(key==="ArrowDown")loop.y=clamp(loop.y+18,8,205);
    },
    update(_dt,reduced) { return perched && !reduced; },
  };
}
