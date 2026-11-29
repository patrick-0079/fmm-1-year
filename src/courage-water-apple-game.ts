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
  let route:AppleRoute="basket", chosen=false, rolling=-1;
  let held:"fruit"|"lever"|"push"|undefined;
  let hand:Point|undefined, origin:Point|undefined;
  let carry=0, keyboardCarrying=false, candidate:AppleRoute|undefined;
  const start=stageAt(appleStart), basket=stageAt(appleInBasket), fork=stageAt(lever);
  function setFruit() {loaded=true;chosen=false;keyboardCarrying=false;hand=undefined;save("load",1);}
  function push() {if(!loaded||!chosen||rolling>=0)return; loaded=false;rolling=0;hand=undefined;save(route,2);}
  function cancel(){held=undefined;origin=undefined;hand=undefined;candidate=undefined;keyboardCarrying=false;carry=0;}
  return {
    title:"木苹果滚道",
    hint(keyboard) {
      if(rolling>=0)return route==="bell"?"木苹果朝铜铃滚去，听听铃舌响在哪里。":"木苹果正沿着两层木槽滚进藤篮。";
      if(keyboardCarrying)return carry>=1?"木苹果到了上层起点，按空格放稳。":"按 ← 把木苹果移向左上方的起点。";
      if(!loaded)return (completed?"果子落稳了，可以再玩一次。":"")+ (keyboard?"按空格从藤篮拿起木苹果，再往左送上轨道。":"从右边藤篮拿起木苹果，拖到左上层木槽的起点。");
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
      drawAppleRun(c,{loaded,completed,route:candidate??route,dragging:drag,reduced,paintProp,play},furniture);
      // A brass handle pivots the splitter. Its larger knob also gives touch a visible grip.
      c.save();c.translate(lever.x,lever.y);c.rotate((candidate??route)==="bell"?-.38:.3);
      ink(c,"M0 0 L3.2 5.8 L6.4 7.1","#6f563a",2.1);
      ink(c,"M.5 .2 L3.6 5.4 L6 6.5","#ddbd74",1.1);
      dot(c,6.6,6.9,2.2,1.8,"#ae783a");dot(c,6.4,6.3,1.5,1,"#efd18a");c.restore();
      c.restore();
      if(rolling>=0)return;
      if(!loaded){shine(c,start,17,7);if(!drag)shine(c,basket,22,10);}
      else if(!chosen)shine(c,{x:fork.x+12,y:fork.y+12},17,13);
      else if(!drag){ink(c,`M${start.x+5} ${start.y-25} l24 5 -6 -5 m6 5 -6 2`,"#fff0bd",2.5);}
    },
    pointer(kind,at){
      if(rolling>=0)return;
      if(kind==="cancel"){cancel();return;}
      if(kind==="down"){
        if(!loaded&&near(at,basket,31)){cancel();held="fruit";hand=at;}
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
        if(!keyboardCarrying&&accepts(key)&&!repeat){keyboardCarrying=true;carry=0;hand=basket;return;}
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
      if(rolling>=playSeconds){rolling=-1;completed=true;chosen=false;}
      return true;
    },
  };
}

const joints=[{x:144,y:111},{x:275,y:139},{x:420,y:173}];
const aligned=[Math.atan2(28,131),Math.atan2(34,145)];
const loose=[.68,-.29];
const lengths=[Math.hypot(131,28), Math.hypot(145,34)];
const knob={x:116,y:87};
const liftNeeded=27;
function boardEnd(i:number,angle:number):Point{
  return{x:joints[i].x+lengths[i]*Math.cos(angle),y:joints[i].y+lengths[i]*Math.sin(angle)};
}
function flume(c:Ink,p:Point,len:number,angle:number,paintProp:WorkshopPropPainter) {
  c.save();c.translate(p.x,p.y);c.rotate(angle);
  const width=len+7;
  paintProp(c,"channel",-3.5,-width*111/376*.47,width);
  c.restore();
}
function sluiceGame(savedStep:number,save:SaveMove,paintProp:WorkshopPropPainter):WorkshopGame {
  let stage=Math.min(3,Math.max(0,savedStep)),lift=stage===3?4:0,run=-1;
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
    hint(keyboard){
      if(run>=0)return "水沿着两段木槽流到花床，干土一点点变深了。";
      if(stage<2){
        const section=stage===0?"第一段木槽":"第二段木槽";
        if(Math.abs(angles[stage]-aligned[stage])<=.115)
          return section+"已对准铜座。"+(keyboard?"按空格扣好。":"松手扣好。");
        return keyboard?"按 ← 或 → 转动"+section+"，让槽口对准下一枚铜座，再按空格扣好。"
          :"拖动"+section+"的自由端，让槽口贴合下一枚铜座，再松手。";
      }
      if(lift>=liftNeeded)return keyboard?"闸板抬到顶了，按空格放水。":"闸板抬到顶了，松手放水。";
      return (stage===3?"鸢尾花床已经湿润。":"两段木槽都扣好了。")+(keyboard?"按 ↑ 抬高木闸，再按空格放水。":"握住左边的铜横柄向上提，再松手放水。");
    },
    draw(c,elapsed){
      const wet=stage>=3?1:run<0?0:clamp((run-.68)/1.2,0,1);
      const t=reduce()?0:elapsed;
      if(wet){dot(c,453,184,35*wet,9*wet,"#785c3a64");dot(c,477,188,24*wet,7*wet,"#75563965");}
      for(const p of joints){
        dot(c,p.x,p.y+10,13,4.3,"#5e513b30");
        paint(c,`M${p.x-8} ${p.y-2} l17 2 -2 10 -14 -1Z`,"#9b784b","#715c3d",.8);
        dot(c,p.x,p.y,7.6,4.6,"#b18c4e");dot(c,p.x,p.y,5.5,2.9,"#e3c785");
      }
      for(let i=0;i<2;i++)flume(c,joints[i],lengths[i],angles[i],paintProp);
      // Stone sill, two mortised oak posts, sliding gate and bronze handhold.
      paint(c,"M77 109 Q87 94 112 94 L142 105 L145 118 L109 119 L82 118Z","#9c987b","#746f57",1.3);
      paint(c,"M83 59 L91 55 L99 60 L98 120 L84 120Z","#ab875c","#65523a",1.4);
      paint(c,"M132 62 L141 60 L147 66 L146 117 L133 118Z","#ba9465","#755c42",1.45);
      ink(c,"M89 62 l-.6 52 M137 69 l-.3 42","#dfc295",1.2);
      c.save();c.translate(0,-lift);
      paintProp(c,"gate",97,78,37);c.restore();
      flume(c,{x:118,y:106},26,.15,paintProp);
      const f=run<0?(stage===3?1:0):clamp(run/1.75,0,1);
      if(f){
        const path=new Path2D("M112 108 Q128 106 144 111 L275 139 L420 173 Q437 182 451 183 Q465 182 480 189");
        c.save();c.lineCap="round";c.strokeStyle=run<0?"#72a9a6":"#76b7bf";c.lineWidth=run<0?3.2:6.5;
        c.setLineDash([Math.max(.1,f*390),500]);c.stroke(path);c.strokeStyle="#dbf1df";c.lineWidth=1.3;
        c.beginPath();c.rect(103,30,Math.max(0,f*390),165);c.clip();c.setLineDash([7,13]);c.lineDashOffset=-t*17;c.stroke(path);c.restore();
      }
      if(wet){
        c.save();c.translate(479,190);
        for(let i=0;i<5;i++){c.save();c.rotate((i-2)*(.19+.14*wet));
          paint(c,"M0 0 Q-4 -12 -1 -29 Q4 -16 1 0Z",i%2?"#698353":"#54754e");c.restore();}
        c.restore();
      }
      c.save();c.translate(480,191);
      if(!reduce() && run>=0)c.rotate(Math.sin(run*7)*.035*wet*(1-clamp(run/2.8,0,1)));
      paintProp(c,"irises",-30,-60,60);c.restore();
      if(run<0 && stage<2){shine(c,boardEnd(stage,angles[stage]),11,8);shine(c,joints[stage+1],12,8);}
      else if(run<0)shine(c,{x:knob.x,y:knob.y-lift},21,12);
    },
    pointer(kind,p){
      if(run>=0)return;
      if(kind==="cancel"){
        if(holding==="rail" && stage<2)angles[stage]=startAngle;
        holding=undefined;lift=stage===3?4:0;return;
      }
      if(kind==="down"){
        if(stage<2){
          const pivot=joints[stage],angle=angles[stage],dx=p.x-pivot.x,dy=p.y-pivot.y;
          const along=dx*Math.cos(angle)+dy*Math.sin(angle),across=-dx*Math.sin(angle)+dy*Math.cos(angle);
          if(along>18&&along<lengths[stage]+20&&Math.abs(across)<19){startAngle=angles[stage];holding="rail";}
        }else if(near(p,{x:knob.x,y:knob.y-lift},28)){holding="gate";handY=p.y+lift;}
        return;
      }
      if(holding==="rail"&&stage<2){
        const pivot=joints[stage];
        if(!near(p,pivot,22))angles[stage]=clamp(Math.atan2(p.y-pivot.y,p.x-pivot.x),-.47,.94);
        if(kind==="up"){seat();holding=undefined;}
      }else if(holding==="gate"){
        lift=clamp(handY-p.y,0,liftNeeded+5);
        if(kind==="up"){open();if(run<0)lift=stage===3?4:0;holding=undefined;}
      }
    },
    key(key,repeat){
      if(run>=0)return;
      if(stage<2){
        if(key==="ArrowLeft"||key==="ArrowRight")angles[stage]=clamp(angles[stage]+(key==="ArrowLeft"?-.1:.1),-.47,.94);
        else if(accepts(key)&&!repeat)seat();
      }else if(key==="ArrowUp"||key==="ArrowDown")lift=clamp(lift+(key==="ArrowUp"?10:-10),stage===3?4:0,liftNeeded+5);
      else if(accepts(key)&&!repeat)open();
    },
    update(dt,reduced){
      if(run<0)return stage===3 && !reduced;
      run+=dt;
      if(run>=2.8){run=-1;stage=3;lift=4;}
      return true;
    },
  };
}

export function createWaterAppleGame(id:"courage-sluice"|"courage-apple-run",savedStep:number,complete:SaveMove,paintProp:WorkshopPropPainter,resumeLoaded=false):WorkshopGame {
  return id==="courage-sluice"?sluiceGame(savedStep,complete,paintProp):appleGame(savedStep,complete,paintProp,resumeLoaded);
}
