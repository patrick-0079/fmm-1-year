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
  c.moveTo(points[0].x,points[0].y);
  for (let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i];
    const slack=Math.min(13,Math.abs(b.x-a.x)*.08);
    c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+slack,b.x,b.y);
  }
  c.strokeStyle = "#705239"; c.lineWidth = width + 1.6; c.stroke();
  c.strokeStyle = "#e6c797"; c.lineWidth = width; c.stroke();
  c.strokeStyle = "#fff0ca"; c.setLineDash([2, 4]); c.lineWidth = 1; c.stroke(); c.setLineDash([]);
}

export function flowerGame(saved: number, paint: WorkshopPropPainter, advance: (step: number) => void): WorkshopGame {
  const root = {x:267, y:242}, loose = {x:147, y:207};
  const support = {x:272,y:74};
  const wraps = [{x:294,y:164}, {x:253,y:153}, {x:290,y:149}];
  let stage = saved, angle = stage ? 0 : 1.04, next = 0, sway = 0;
  let hand: Point | undefined, gripAngle = angle;
  let gripOffset = {x:0,y:0};
  const blossom = () => ({x:root.x + Math.sin(angle) * 143, y:root.y - Math.cos(angle) * 143});
  function upright() { angle = 0; hand = undefined; stage = 1; advance(1); }
  function tied() { hand = undefined; stage = 2; sway = 1; advance(2); }
  return {
    title: "扶起蜀葵",
    get finished() { return stage === 2; },
    replayLabel: "轻碰花穗",
    replay() { sway=1; },
    hint(keys) {
      if (stage === 2) return "蜀葵扶好了。棉绳托住花茎，粉色花穗在风里轻轻摇晃。";
      if (!stage) return keys ? "按 ← 慢慢扶起花茎，靠到竹架上。" : "捧住倒下的粉色花穗，向左上方扶到竹架旁。";
      return keys ? ["按 → 把棉绳送到竹架边。", "按 ← 绕过花茎。", "按 → 拉紧绳结。"][next]
        : next ? "跟着亮起的位置绕过花茎，再把绳尾拉紧。" : "从线轴拖出棉绳，沿亮点绕过花茎和竹架。";
    },
    draw(c) {
      c.save();
      paint(c,"bamboo",190,34,95);
      const contact=c.createRadialGradient(0,0,0,0,0,1);
      contact.addColorStop(0,"#5239216b");contact.addColorStop(1,"#52392100");
      c.save();c.translate(104,228);c.scale(44,6);
      c.fillStyle=contact;c.fillRect(-1,-1,2,2);c.restore();
      paint(c,"spool",62,181,88);
      c.save(); c.translate(root.x,root.y); c.rotate(angle + Math.sin(sway*12)*sway*.065);
      paint(c,"flower",-47,-199,94,199); c.restore();
      if (stage === 2) {
        paint(c,"cottonKnot",261,164,20);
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
    get finished() { return saved === 2; },
    replayLabel: "再看山雀",
    replay: place,
    hint(keys) {
      if(saved===2) return "两只山雀都来过了。枝头留着食环，鸟儿还会回来。";
      if(perched) return "食环已经挂好。收起近景，走到鸟架左下方的矮树墩旁等山雀。";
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
      const branch=new Path2D("M405 41 Q397 44 393 46 Q388 49 386 56 Q384 60 382 55 Q383 57 384 54 Q386 48 391 45 L388 40 L393 44 Q400 40 405 41Z");
      c.fillStyle="#6a4a2c";c.fill(branch);
      c.strokeStyle="#d4a065";c.lineWidth=1;c.lineCap="round";
      c.beginPath();c.moveTo(400,42);c.quadraticCurveTo(389,46,386,51);c.stroke();
      if(!perched && !held) {
        c.save();c.translate(stump.x,stump.y+21);c.rotate(-.06);
        c.fillStyle="#50371d42";c.beginPath();c.ellipse(0,2,26,6,0,0,2*Math.PI);c.fill();
        paint(c,"restingRing",-26,-30,52);c.restore();
      } else {
        const at=perched ? twig : loop;
        c.save(); c.translate(at.x,at.y); if(perched)c.rotate(Math.sin(t*1.6)*.023);
        paint(c,"ring",-25,-3,50);
        if(saved===2){
          // Both feet grip the near edge and follow the swinging seed ring.
          c.save();c.translate(-19,38);
          c.rotate(.055+.045*Math.sin(t*3));paint(c,"bird",-32,-37,50);c.restore();
        }
        c.restore();
      }
      if(!perched) guide(c,twig,10);
      if(saved===2){
        c.save();c.translate(477,62);c.scale(-1,1);c.rotate(-.06);
        paint(c,"bird",-25,-29,39);c.restore();
      }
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
