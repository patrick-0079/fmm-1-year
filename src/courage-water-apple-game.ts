import type { Point } from "./core.ts";
import type { WorkshopGame, WorkshopPropPainter } from "./courage-workshop-types.ts";
import { appleInBasket, appleStart, type AppleRoute } from "./courage-apple-track.ts";
import { closeupAppleFurniture, drawAppleRun, struckBellAngle } from "./courage-apple-art.ts";

type SaveMove = (motion: "turn"|"water"|"basket"|"bell"|"load", step: number) => void;
type Ink = CanvasRenderingContext2D;
const accepts = (key:string) => key === " " || key === "Enter" || key === "Space" || key === "Spacebar";
const clamp = (n:number,lo:number,hi:number) => Math.max(lo,Math.min(hi,n));
const near = (a:Point,b:Point,r:number) => Math.hypot(a.x-b.x,a.y-b.y)<=r;
const reduce = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Both sizes use the same two troughs, branch, clapper and basket contacts.
const zoom=2.4;
const stageAt=(p:Point):Point=>({x:107+(p.x-1177)*zoom,y:42+(p.y-469)*zoom});
const mapAt=(p:Point):Point=>({x:1177+(p.x-107)/zoom,y:469+(p.y-42)/zoom});
const lever={x:1297,y:516.5};
const pushDistance=26;
const playSeconds=2.1;
const seeds=(s:string)=>new Path2D(s);
function ink(c:Ink,d:string,color:string,width:number) {
  c.lineCap="round";c.lineJoin="round";c.strokeStyle=color;c.lineWidth=width;c.stroke(seeds(d));
}
function paint(c:Ink,d:string,color:string|CanvasGradient,line?:string,width=1) {
  const p=seeds(d);c.fillStyle=color;c.fill(p);if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke(p);}
}
function dot(c:Ink,x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill();
}
function shine(c:Ink,at:Point,width:number,height:number) {
  c.save();c.strokeStyle="#ffedb9";c.lineWidth=1.4;c.setLineDash([4,4]);
  c.beginPath();c.ellipse(at.x,at.y,width,height,0,0,Math.PI*2);c.stroke();c.restore();
}

function appleGame(savedStep:number,save:SaveMove,paintProp:WorkshopPropPainter,resumeLoaded:boolean):WorkshopGame {
  let loaded=savedStep===1 || resumeLoaded, completed=savedStep>=2;
  let settled=completed && !loaded, lastRoute:AppleRoute|undefined;
  let route:AppleRoute="basket", chosen=false, rolling=-1;
  let held:"fruit"|"lever"|"push"|undefined;
  let hand:Point|undefined, origin:Point|undefined;
  let carry=0, keyboardCarrying=false, candidate:AppleRoute|undefined;
  const start=stageAt(appleStart), basket=stageAt(appleInBasket), fork=stageAt(lever);
  function setFruit() {loaded=true;chosen=false;keyboardCarrying=false;hand=undefined;save("load",1);}
  function push() {if(!loaded||!chosen||rolling>=0)return; loaded=false;rolling=0;hand=undefined;lastRoute=route;save(route,2);}
  function cancel(){held=undefined;origin=undefined;hand=undefined;candidate=undefined;keyboardCarrying=false;carry=0;}
  return {
    title:"木苹果滚道",
    get finished(){return settled;},
    replayLabel:"再滚一次",
    replay(){settled=false;},
    hint(keyboard) {
      if(rolling>=0)return route==="bell"?"木苹果朝铜铃滚去，听听铃舌响在哪里。":"木苹果正沿着两层木槽滚进藤篮。";
      if(settled){
        if(lastRoute==="bell")return "铜铃叮地响了一声，木苹果落进了藤篮。这一趟滚完了。";
        if(lastRoute==="basket")return "木苹果沿着弯槽落进藤篮，在篮底晃了两下，停稳了。";
        return "刻着苹果的木牌立在轨道旁。木苹果好好地躺在藤篮里。";
      }
      if(keyboardCarrying)return carry>=1?"木苹果到了上层起点，按空格放稳。":"按 ← 把木苹果移向左上方的起点。";
      if(!loaded)return keyboard?"按空格从藤篮拿起木苹果，再往左送上轨道。":"从右边藤篮拿起木苹果，拖到左上层木槽的起点。";
      if(!chosen)return keyboard?"按 ↑ 把岔片拨向铜铃，按 ↓ 拨向果篮。":"握住黄铜岔柄，上拨通往铜铃，下拨通往果篮。";
      return (route==="bell"?"岔片朝向铜铃。":"岔片朝向果篮。")+(keyboard?"按空格轻推木苹果。":"从左上起点把木苹果向右推出。");
    },
    draw(c) {
      const drag=hand && (held==="fruit" || keyboardCarrying || held==="push") ? mapAt(hand) : undefined;
      c.save();c.translate(107,42);c.scale(zoom,zoom);c.translate(-1177,-469);
      const play=rolling<0?undefined:{route,fraction:rolling/playSeconds};
      const reduced=reduce();
      const furniture = (context:Ink) => closeupAppleFurniture(context,paintProp,struckBellAngle(play,reduced));
      furniture(c);
      drawAppleRun(c,{loaded,completed,route:candidate??route,dragging:drag,reduced,paintProp,play},furniture,paintProp);
      // A brass handle pivots the splitter. Its larger knob also gives touch a visible grip.
      c.save();c.translate(lever.x,lever.y);c.rotate((candidate??route)==="bell"?.6:1.05);
      paintProp(c,"crank",-2.1,-2,12);c.restore();
      c.restore();
      if(rolling>=0 || settled)return;
      if(!loaded){shine(c,start,17,7);if(!drag)shine(c,basket,22,10);}
      else if(!chosen)shine(c,{x:fork.x+12,y:fork.y+12},17,13);
      else if(!drag){ink(c,`M${start.x+5} ${start.y-25} l24 5 -6 -5 m6 5 -6 2`,"#fff0bd",2.5);}
    },
    pointer(kind,at){
      if(rolling>=0)return;
      if(kind==="cancel"){cancel();return;}
      if(kind==="down"){
        if(!loaded&&near(at,basket,31)){cancel();settled=false;held="fruit";hand=at;}
        else if(loaded&&near(at,{x:fork.x+10,y:fork.y+7},37)){held="lever";origin=at;candidate=undefined;}
        else if(loaded&&chosen&&near(at,start,31)){held="push";origin=at;hand=start;}
        return;
      }
      if(!held)return;
      if(held==="fruit"){
        hand=at;
        if(kind==="up"){if(near(at,start,31))setFruit();cancel();}
      } else if(held==="lever" && origin){
        const dy=at.y-origin.y;
        if(Math.abs(dy)>=9)candidate=dy<0?"bell":"basket";
        if(kind==="up"){if(candidate){route=candidate;chosen=true;}cancel();}
      } else if(held==="push" && origin){
        const shift=clamp(at.x-origin.x,0,pushDistance);
        hand={x:start.x+shift*.28,y:start.y+shift*.065};
        if(kind==="up"){if(shift>=pushDistance*.85)push();cancel();}
      }
    },
    key(key,repeat){
      if(rolling>=0)return;
      if(!loaded){
        if(!keyboardCarrying&&accepts(key)&&!repeat){settled=false;keyboardCarrying=true;carry=0;hand=basket;return;}
        if(!keyboardCarrying)return;
        if(key==="ArrowLeft"||key==="ArrowRight"){
          carry=clamp(carry+(key==="ArrowLeft"?.25:-.25),0,1);
          hand={x:basket.x+(start.x-basket.x)*carry,y:basket.y+(start.y-basket.y)*carry-25*Math.sin(carry*Math.PI)};
        }else if(accepts(key)&&!repeat&&carry===1){setFruit();cancel();}
        return;
      }
      if(key==="ArrowUp"||key==="ArrowDown"){route=key==="ArrowUp"?"bell":"basket";chosen=true;}
      else if(accepts(key)&&!repeat)push();
    },
    update(dt){
      if(rolling<0)return false;
      rolling+=dt;
      if(rolling>=playSeconds){rolling=-1;completed=true;settled=true;chosen=false;}
      return true;
    },
  };
}

const joints=[{x:144,y:111},{x:275,y:139},{x:420,y:173}];
const aligned=[Math.atan2(28,131),Math.atan2(34,145)];
const loose=[.68,-.29];
const lengths=[Math.hypot(131,28), Math.hypot(145,34)];
const knob={x:116,y:80};
const liftNeeded=27, wateringGap=10;
function boardEnd(i:number,angle:number):Point{
  return{x:joints[i].x+lengths[i]*Math.cos(angle),y:joints[i].y+lengths[i]*Math.sin(angle)};
}
function flume(c:Ink,p:Point,length:number,angle:number,paintProp:WorkshopPropPainter) {
  c.save();c.translate(p.x,p.y);c.rotate(angle);
  // Crop the end boards off the illustrated tray. The open ends meet over a
  // stone saddle; the near board remains in front of the water surface.
  const depth=length<30?18:29;
  c.beginPath();c.rect(-.5,-depth/2,length+1,depth);c.clip();
  paintProp(c,"channel",-length*.094,-depth/2,length*1.20,depth);
  for(const x of [5,length-6]){
    dot(c,x,depth*.26,1.6,1.5,"#715532");dot(c,x-.3,depth*.26-.5,.8,.7,"#e4bd75");
  }
  c.restore();
}
function waterInFlume(c:Ink,at:Point,angle:number,length:number,reach:number,time:number) {
  if(reach<=0)return;
  c.save();c.translate(at.x,at.y);c.rotate(angle);
  const end=Math.min(length+.6,reach),width=length<30?4.5:6.3;
  const polished=c.createLinearGradient(0,-2-width,0,-.5+width*.22);
  polished.addColorStop(0,"#477a738a");polished.addColorStop(.45,"#97bdb1b8");polished.addColorStop(1,"#618f8f9c");
  paint(c,`M0 ${-2-width} Q${end*.36} ${-4-width} ${end*.81} ${-2-width} Q${end} ${-3-width} ${end} -4 Q${end-.6} -.6 ${end*.83} -.8 Q${end*.42} 1 0 -1.4Z`,polished);
  c.beginPath();c.rect(0,-2-width,end,width+1.7);c.clip();
  for(const [start,size,speed,offset] of [[.08,6,7,0],[.24,15,6,1.6],[.63,7,5,-.4],[.8,12,5.4,.5]]){
    const phase=time*speed*.033+start*6;
    const x=start*length+Math.sin(phase)*5, y=-4.4+offset;
    c.save();c.globalAlpha*=.45+.36*Math.sin(phase+.4);
    ink(c,`M${x} ${y} q${size*.4} -1.4 ${size} -.1`,"#f3f1cc",.88);c.restore();
  }
  c.restore();
}
function wetBank(c:Ink,wet:number) {
  if(wet<=0)return;
  c.save();c.translate(461,182);c.scale(wet,wet);
  const earth=c.createRadialGradient(4,1,2,3,1,38);
  earth.addColorStop(0,"#665938aa");earth.addColorStop(.55,"#77603f94");earth.addColorStop(1,"#83653c00");
  paint(c,"M-37 -7 Q-25 -7 -14 -4 Q-7 -6 2 -4 Q9 -3 12 -6 Q29 -4 37 0 Q32 4 40 6 Q25 12 10 7 Q2 11 -13 5 Q-24 6 -30 1Z",earth);
  c.restore();
}
function spillWater(c:Ink,reach:number,time:number) {
  if(reach<=0)return;
  c.save();c.translate(419,170);c.beginPath();c.rect(-1,-9,Math.min(67,reach),37);c.clip();
  const water=c.createLinearGradient(0,-6,0,22);
  water.addColorStop(0,"#629e9de8");water.addColorStop(.38,"#a4cdb9d4");water.addColorStop(1,"#8fb7a288");
  paint(c,"M-.8 -6 Q5 -6 7 1 Q9 8 16 8 Q24 6 31 13 Q36 15 44 14 Q52 14 62 19 Q52 18 46 17 Q39 17 33 18 Q28 16 22 13 Q18 12 15 13 Q6 12 3 4 Q1 1 -.8 .8Z",water);
  ink(c,"M1 -4 Q4 -3 6 3 M7 6 q3 5 7 4 M20 10 q4 0 9 4","#f1ecd2c2",1.15);
  const ring=(time*.7)%1;
  c.globalAlpha*=1-ring;
  ink(c,`M${13-ring*5} 13 q${5+ring*4} ${2+ring} ${10+ring*5} 0`,"#d2e2cad6",.8);
  c.restore();
}
function sluiceGame(savedStep:number,save:SaveMove,paintProp:WorkshopPropPainter):WorkshopGame {
  let stage=Math.min(3,Math.max(0,savedStep)),lift=stage===3?wateringGap:0,run=-1;
  let settled=stage===3;
  const angles=loose.map((a,i)=>stage>i?aligned[i]:a);
  let holding:"rail"|"gate"|undefined;
  let handY=0, startAngle=0;
  function seat() {
    if(stage>1 || Math.abs(angles[stage]-aligned[stage])>.115)return false;
    angles[stage]=aligned[stage];stage++;save("turn",stage);return true;
  }
  function open(){if(stage<2||run>=0||lift<liftNeeded)return;run=0;lift=liftNeeded;save("water",3);}
  return {
    title:"鸢尾水闸",
    get finished(){return settled;},
    replayLabel:"再放一次水",
    replay(){settled=false;},
    hint(keyboard){
      if(run>=0)return stage===3?"细水再次淌过木槽，鸢尾脚边泛起了涟漪。":"水沿着两段木槽流到花床，干土一点点变深了。";
      if(settled)return "引水完成。细水流进花床，鸢尾舒展开了叶子。";
      if(stage<2){
        const section=stage===0?"第一段木槽":"第二段木槽";
        if(Math.abs(angles[stage]-aligned[stage])<=.115)
          return section+"已对准铜座。"+(keyboard?"按空格扣好。":"松手扣好。");
        return keyboard?"按 ← 或 → 转动"+section+"，让槽口对准下一枚铜座，再按空格扣好。"
          :"拖动"+section+"的自由端，让槽口贴合下一枚铜座，再松手。";
      }
      if(lift>=liftNeeded)return keyboard?"闸板抬到顶了，按空格放水。":"闸板抬到顶了，松手放水。";
      return (stage===3?"木槽还通着。":"两段木槽都扣好了。")+(keyboard?"按 ↑ 抬高木闸，再按空格放水。":"握住左边的铜横柄向上提，再松手放水。");
    },
    draw(c,elapsed){
      const wet=stage>=3?1:run<0?0:clamp((run-.68)/1.2,0,1);
      const t=reduce()?0:elapsed;
      wetBank(c,wet);
      for(const p of joints){
        dot(c,p.x+1.2,p.y+20,19,4.4,"#5e513b36");
        paintProp(c,"socket",p.x-19,p.y-6.2,38);
      }
      for(let i=0;i<2;i++)flume(c,joints[i],lengths[i],angles[i],paintProp);
      paintProp(c,"gateFrame",80,54,69);
      const outlet={x:118,y:106};
      flume(c,outlet,26,.15,paintProp);
      const f=run<0?(stage===3?1:0):clamp(run/1.75,0,1);
      if(f){
        let reach=f*(26+lengths[0]+lengths[1]+66);
        waterInFlume(c,outlet,.15,26,reach,t);
        reach-=26;
        for(let i=0;i<2;i++){
          waterInFlume(c,joints[i],angles[i],lengths[i],reach,t+i*.43);
          reach-=lengths[i];
        }
        spillWater(c,reach,t);
      }
      // The gate slides inside the stone sill. When left ajar it screens the
      // upstream part of the little outlet and exposes the stream below.
      c.save();c.beginPath();c.rect(93,34,46,80);c.clip();
      paintProp(c,"gate",99,74-lift,33);c.restore();
      c.save();c.translate(480,191);
      c.rotate((1-wet)*.12+(!reduce() && run>=0 ? Math.sin(run*7)*.035*wet*(1-clamp(run/2.8,0,1)):0));
      paintProp(c,"irises",-30,-60,60);c.restore();
      if(run<0 && stage<2){shine(c,boardEnd(stage,angles[stage]),11,8);shine(c,joints[stage+1],12,8);}
      else if(run<0 && !settled)shine(c,{x:knob.x,y:knob.y-lift},21,12);
    },
    pointer(kind,p){
      if(run>=0)return;
      if(kind==="cancel"){
        if(holding==="rail" && stage<2)angles[stage]=startAngle;
        holding=undefined;lift=stage===3?wateringGap:0;return;
      }
      if(kind==="down"){
        if(stage<2){
          const pivot=joints[stage],angle=angles[stage],dx=p.x-pivot.x,dy=p.y-pivot.y;
          const along=dx*Math.cos(angle)+dy*Math.sin(angle),across=-dx*Math.sin(angle)+dy*Math.cos(angle);
          if(along>18&&along<lengths[stage]+20&&Math.abs(across)<19){startAngle=angles[stage];holding="rail";}
        }else if(near(p,{x:knob.x,y:knob.y-lift},28)){settled=false;holding="gate";handY=p.y+lift;}
        return;
      }
      if(holding==="rail"&&stage<2){
        const pivot=joints[stage];
        if(!near(p,pivot,22))angles[stage]=clamp(Math.atan2(p.y-pivot.y,p.x-pivot.x),-.47,.94);
        if(kind==="up"){seat();holding=undefined;}
      }else if(holding==="gate"){
        lift=clamp(handY-p.y,0,liftNeeded+5);
        if(kind==="up"){open();if(run<0)lift=stage===3?wateringGap:0;holding=undefined;}
      }
    },
    key(key,repeat){
      if(run>=0)return;
      if(stage<2){
        if(key==="ArrowLeft"||key==="ArrowRight")angles[stage]=clamp(angles[stage]+(key==="ArrowLeft"?-.1:.1),-.47,.94);
        else if(accepts(key)&&!repeat)seat();
      }else if(key==="ArrowUp"||key==="ArrowDown"){
        if(settled && (key!=="ArrowUp" || repeat))return;
        settled=false;
        lift=clamp(lift+(key==="ArrowUp"?10:-10),stage===3?wateringGap:0,liftNeeded+5);
      }
      else if(accepts(key)&&!repeat)open();
    },
    update(dt,reduced){
      if(run<0)return stage===3 && !reduced;
      run+=dt;
      if(run>=2.8){run=-1;stage=3;lift=wateringGap;settled=true;}
      return true;
    },
  };
}

export function createWaterAppleGame(id:"courage-sluice"|"courage-apple-run",savedStep:number,complete:SaveMove,paintProp:WorkshopPropPainter,resumeLoaded=false):WorkshopGame {
  return id==="courage-sluice"?sluiceGame(savedStep,complete,paintProp):appleGame(savedStep,complete,paintProp,resumeLoaded);
}
